from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload, selectinload

from app.db import get_db
from app.deps import get_current_employee
from app.models import (
    Customer,
    Employee,
    PosReturn,
    PosReturnLine,
    PosSale,
    PosSaleLine,
    PosSetting,
    ProductVariant,
)
from app.routers.pos_sales import _money, _prepare_lines
from app.schemas import PosReturnCreate, PosReturnOut
from app.services import inventory as inv
from app.services.inventory import default_location_id

router = APIRouter(prefix="/pos-returns", tags=["pos-returns"])

MONEY = Decimal("0.01")


@router.post("/{sale_id}", response_model=PosReturnOut, status_code=201)
def create_return(
    sale_id: int,
    payload: PosReturnCreate,
    db: Session = Depends(get_db),
    employee: Employee = Depends(get_current_employee),
):
    sale = db.get(PosSale, sale_id, options=[selectinload(PosSale.lines)])
    if sale is None:
        raise HTTPException(status_code=404, detail="Sale not found")
    if sale.shop_id != employee.shop_id:
        raise HTTPException(status_code=403, detail="Cross-shop access denied")
    if sale.status != "completed":
        raise HTTPException(
            status_code=400, detail="Only completed sales can be returned"
        )

    setting = db.scalar(select(PosSetting).where(PosSetting.shop_id == sale.shop_id))
    allow_cash_refund = bool(setting and setting.allow_cash_refund)
    if payload.resolution == "refund" and not allow_cash_refund:
        raise HTTPException(
            status_code=400,
            detail="Cash refunds are disabled in POS settings. Use a credit note or exchange.",
        )
    if payload.resolution == "exchange" and not payload.exchange_items:
        raise HTTPException(status_code=400, detail="Add replacement items to exchange")

    lines_by_id = {line.id: line for line in sale.lines}
    prepared: list[tuple[PosSaleLine, int, Decimal, Decimal]] = []
    returned_total = Decimal("0")
    for item in payload.lines:
        line = lines_by_id.get(item.line_id)
        if line is None:
            raise HTTPException(status_code=400, detail="Return line not found on sale")
        remaining = line.qty - (line.returned_qty or 0)
        if item.qty > remaining:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot return {item.qty} of {line.product_name}; only {remaining} remaining",
            )
        per_unit = (
            (Decimal(line.line_total) / Decimal(line.qty)).quantize(MONEY)
            if line.qty
            else Decimal("0")
        )
        amount = (per_unit * item.qty).quantize(MONEY)
        returned_total += amount
        prepared.append((line, item.qty, amount, per_unit))
    returned_total = returned_total.quantize(MONEY)

    location_id = default_location_id(db, sale.shop_id)
    for line, qty, _amount, _unit in prepared:
        if line.variant_id is not None:
            if location_id is not None:
                inv.receive(
                    db,
                    line.variant_id,
                    location_id,
                    qty,
                    actor_id=employee.id,
                    reason=f"return {sale.reference}",
                )
            else:
                db.execute(
                    update(ProductVariant)
                    .where(ProductVariant.id == line.variant_id)
                    .values(stock=ProductVariant.stock + qty)
                )
        line.returned_qty = (line.returned_qty or 0) + qty

    exchange_sale: PosSale | None = None
    exchange_total = Decimal("0")
    if payload.resolution == "exchange":
        try:
            exchange_lines, exchange_subtotal, _location = _prepare_lines(
                db, sale.shop_id, employee.id, payload.exchange_items, apply_stock=True
            )
        except inv.StockError as exc:
            db.rollback()
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        exchange_tax = (exchange_subtotal * Decimal("5") / Decimal("100")).quantize(
            MONEY
        )
        exchange_total = (exchange_subtotal + exchange_tax).quantize(MONEY)
        exchange_sale = PosSale(
            reference="PENDING",
            shop_id=sale.shop_id,
            customer_id=sale.customer_id,
            subtotal=exchange_subtotal,
            discount=Decimal("0"),
            discount_type="fixed",
            discount_value=Decimal("0"),
            payments=[],
            tax=exchange_tax,
            total=exchange_total,
            payment_method="Exchange",
            sale_date=date.today(),
            note=f"Exchange for {sale.reference}",
            status="completed",
            sold_by_employee_id=employee.id,
            sales_employee_id=employee.id,
        )
        db.add(exchange_sale)
        db.flush()
        exchange_sale.reference = f"POS-{1000 + exchange_sale.id}"
        for line in exchange_lines:
            db.add(PosSaleLine(sale_id=exchange_sale.id, **line))

    refund_amount = Decimal("0")
    credit_amount = Decimal("0")
    if payload.resolution == "refund":
        refund_amount = returned_total
    elif payload.resolution == "credit_note":
        credit_amount = returned_total
    else:  # exchange: settle the difference
        difference = (returned_total - exchange_total).quantize(MONEY)
        if difference > 0:
            if allow_cash_refund:
                refund_amount = difference
            else:
                credit_amount = difference

    record = PosReturn(
        reference="PENDING",
        shop_id=sale.shop_id,
        sale_id=sale.id,
        customer_id=sale.customer_id,
        resolution=payload.resolution,
        total=returned_total,
        refund_amount=refund_amount,
        credit_amount=credit_amount,
        exchange_sale_id=exchange_sale.id if exchange_sale else None,
        reason=(payload.reason or "").strip(),
        note=(payload.note or "").strip(),
        processed_by_employee_id=employee.id,
    )
    db.add(record)
    db.flush()
    record.reference = f"RET-{1000 + record.id}"
    if credit_amount > 0:
        record.credit_note_reference = f"CN-{1000 + record.id}"

    for line, qty, amount, per_unit in prepared:
        db.add(
            PosReturnLine(
                return_id=record.id,
                sale_line_id=line.id,
                product_id=line.product_id,
                variant_id=line.variant_id,
                product_name=line.product_name,
                size=line.size,
                qty=qty,
                unit_price=per_unit,
                line_total=amount,
            )
        )

    if sale.customer_id is not None:
        values = {"total_spend": Customer.total_spend - returned_total + exchange_total}
        if exchange_sale is not None:
            values["orders"] = Customer.orders + 1
            values["visits"] = Customer.visits + 1
            values["last_visit"] = datetime.now(timezone.utc)
        db.execute(
            update(Customer).where(Customer.id == sale.customer_id).values(**values)
        )

    db.commit()
    return db.scalar(
        select(PosReturn)
        .where(PosReturn.id == record.id)
        .options(
            selectinload(PosReturn.lines),
            joinedload(PosReturn.exchange_sale),
        )
    )


@router.get("", response_model=list[PosReturnOut])
def list_returns(
    shop_id: str = Query("s1"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    employee: Employee = Depends(get_current_employee),
):
    if employee.shop_id != shop_id:
        raise HTTPException(status_code=403, detail="Cross-shop access denied")
    stmt = (
        select(PosReturn)
        .where(PosReturn.shop_id == shop_id)
        .options(
            selectinload(PosReturn.lines),
            joinedload(PosReturn.exchange_sale),
        )
        .order_by(PosReturn.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(stmt))
