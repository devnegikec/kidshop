from decimal import Decimal

from app.models import Customer, Employee, Product, ProductVariant
from app.routers.pos_sales import create_pos_sale, update_pos_sale
from app.schemas import PosSaleCreate


def _employee(db) -> Employee:
    employee = Employee(
        shop_id="s1",
        name="Draft Cashier",
        email="draft-cashier@example.test",
        role="cashier",
        permissions=["pos.billing"],
        status="active",
    )
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


def _product(db) -> Product:
    product = Product(
        shop_id="s1",
        name="Draft Tee",
        category="Tops",
        unit_price=Decimal("200"),
        status="active",
    )
    product.variants.append(
        ProductVariant(size="One Size", stock=5, raw_qty=5, unit_price=200)
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def test_draft_then_complete_applies_stock_and_customer_stats(db):
    employee = _employee(db)
    product = _product(db)
    customer = Customer(shop_id="s1", name="Draft Buyer", phone="9990001111")
    db.add(customer)
    db.commit()
    db.refresh(customer)

    draft = create_pos_sale(
        PosSaleCreate(
            status="draft",
            customer_id=customer.id,
            items=[{"product_id": product.id, "size": "One Size", "qty": 2}],
        ),
        db=db,
        employee=employee,
    )

    assert draft.status == "draft"
    assert draft.payments == []
    db.refresh(product)
    db.refresh(customer)
    assert product.variants[0].stock == 5  # drafts don't move stock
    assert customer.orders == 0
    assert float(customer.total_spend) == 0.0

    completed = update_pos_sale(
        draft.id,
        PosSaleCreate(
            status="completed",
            customer_id=customer.id,
            items=[{"product_id": product.id, "size": "One Size", "qty": 2}],
        ),
        db=db,
        employee=employee,
    )

    assert completed.status == "completed"
    db.refresh(product)
    db.refresh(customer)
    assert product.variants[0].stock == 3
    assert customer.orders == 1
    assert float(customer.total_spend) == float(completed.total)
