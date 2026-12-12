from decimal import Decimal

import pytest
from fastapi import HTTPException

from app.models import Customer, Employee, PosSetting, Product, ProductVariant
from app.routers.pos_returns import create_return
from app.routers.pos_sales import create_pos_sale
from app.schemas import PosReturnCreate, PosSaleCreate


def _employee(db) -> Employee:
    employee = Employee(
        shop_id="s1",
        name="Return Cashier",
        email="return-cashier@example.test",
        role="cashier",
        permissions=["pos.billing"],
        status="active",
    )
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


def _product(db, name: str, price: int, stock: int = 5) -> Product:
    product = Product(
        shop_id="s1",
        name=name,
        category="Tops",
        unit_price=Decimal(str(price)),
        status="active",
    )
    product.variants.append(
        ProductVariant(size="One Size", stock=stock, raw_qty=stock, unit_price=price)
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def _completed_sale(db, employee, product, qty=2):
    return create_pos_sale(
        PosSaleCreate(
            items=[{"product_id": product.id, "size": "One Size", "qty": qty}]
        ),
        db=db,
        employee=employee,
    )


def test_refund_is_blocked_until_enabled_and_restocks(db):
    employee = _employee(db)
    product = _product(db, "Refund Tee", 100)
    sale = _completed_sale(db, employee, product)
    line = sale.lines[0]

    payload = PosReturnCreate(
        lines=[{"line_id": line.id, "qty": 1}], resolution="refund"
    )
    with pytest.raises(HTTPException) as blocked:
        create_return(sale.id, payload, db=db, employee=employee)
    assert blocked.value.status_code == 400

    db.add(PosSetting(shop_id="s1", allow_cash_refund=True))
    db.commit()

    record = create_return(sale.id, payload, db=db, employee=employee)
    assert record.resolution == "refund"
    assert float(record.refund_amount) == 100.0
    db.refresh(product)
    assert product.variants[0].stock == 4  # 5 - 2 sold + 1 returned
    db.refresh(line)
    assert line.returned_qty == 1


def test_credit_note_when_refund_disabled(db):
    employee = _employee(db)
    product = _product(db, "Credit Tee", 200)
    sale = _completed_sale(db, employee, product, qty=1)

    record = create_return(
        sale.id,
        PosReturnCreate(
            lines=[{"line_id": sale.lines[0].id, "qty": 1}],
            resolution="credit_note",
        ),
        db=db,
        employee=employee,
    )
    assert record.credit_amount == 200
    assert record.refund_amount == 0
    assert record.credit_note_reference and record.credit_note_reference.startswith(
        "CN-"
    )


def test_exchange_creates_new_sale_and_moves_stock(db):
    employee = _employee(db)
    original = _product(db, "Old Tee", 100)
    replacement = _product(db, "New Tee", 150)
    sale = _completed_sale(db, employee, original, qty=1)

    record = create_return(
        sale.id,
        PosReturnCreate(
            lines=[{"line_id": sale.lines[0].id, "qty": 1}],
            resolution="exchange",
            exchange_items=[
                {"product_id": replacement.id, "size": "One Size", "qty": 1}
            ],
        ),
        db=db,
        employee=employee,
    )

    assert record.exchange_sale_id is not None
    assert record.exchange_reference and record.exchange_reference.startswith("POS-")
    db.refresh(original)
    db.refresh(replacement)
    assert original.variants[0].stock == 5  # returned item restocked
    assert replacement.variants[0].stock == 4  # replacement sold
