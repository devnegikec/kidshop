from datetime import date
from decimal import Decimal

from app.models import Employee, Product, ProductVariant
from app.routers.pos_sales import (
    create_pos_sale,
    set_sales_target,
    team_sales_summary,
)
from app.schemas import PosSaleCreate, SalesTargetIn


def _employee(db, name: str, email: str, permissions: list[str]) -> Employee:
    employee = Employee(
        shop_id="s1",
        name=name,
        email=email,
        role="cashier" if "staff.manage" not in permissions else "store_admin",
        permissions=permissions,
        status="active",
    )
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


def _product(db) -> Product:
    product = Product(
        shop_id="s1",
        name="Team Test Tee",
        category="Tops",
        unit_price=Decimal("250"),
        status="active",
    )
    product.variants.append(
        ProductVariant(size="One Size", stock=10, raw_qty=10, unit_price=250)
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def test_sale_tracks_cashier_and_salesperson_and_targets(db):
    cashier = _employee(db, "Cashier One", "cashier-team@example.test", ["pos.billing"])
    salesperson = _employee(
        db, "Sales Star", "sales-team@example.test", ["pos.billing"]
    )
    owner = _employee(db, "Owner", "owner-team@example.test", ["staff.manage"])
    product = _product(db)

    sale = create_pos_sale(
        PosSaleCreate(
            sales_employee_id=salesperson.id,
            items=[{"product_id": product.id, "size": "One Size", "qty": 2}],
        ),
        db=db,
        employee=cashier,
    )

    assert sale.sold_by_employee_id == cashier.id
    assert sale.sold_by_name == "Cashier One"
    assert sale.sales_employee_id == salesperson.id
    assert sale.sales_person_name == "Sales Star"

    period = date.today().strftime("%Y-%m")
    summary = team_sales_summary(shop_id="s1", period=period, db=db, employee=cashier)
    row = next(item for item in summary if item.employee_id == salesperson.id)
    assert row.orders == 1
    assert row.revenue == float(sale.total)
    assert row.target_amount == 0

    set_sales_target(
        SalesTargetIn(employee_id=salesperson.id, period=period, target_amount=1000),
        db=db,
        employee=owner,
    )

    summary = team_sales_summary(shop_id="s1", period=period, db=db, employee=cashier)
    row = next(item for item in summary if item.employee_id == salesperson.id)
    assert row.target_amount == 1000
    assert row.achieved_percent == round(float(sale.total) / 1000 * 100, 1)
