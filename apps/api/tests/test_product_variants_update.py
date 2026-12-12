from decimal import Decimal

from app.models import Employee, Product, ProductVariant
from app.routers.products import update_product
from app.schemas import ProductUpdate, VariantInput


def _employee(db) -> Employee:
    employee = Employee(
        shop_id="s1",
        name="Manager",
        email="manager-products@example.test",
        role="manager",
        permissions=["products.manage"],
    )
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


def _product(db) -> Product:
    product = Product(
        shop_id="s1",
        name="Original Tee",
        category="Tops",
        unit_price=Decimal("100"),
        status="active",
    )
    product.variants.append(
        ProductVariant(size="4Y", stock=5, raw_qty=5, unit_price=100, sku="OLD")
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def test_update_product_edits_existing_and_adds_variant(db):
    employee = _employee(db)
    product = _product(db)
    existing = product.variants[0]

    update_product(
        product.id,
        ProductUpdate(
            name="Renamed Tee",
            is_online=False,
            variants=[
                VariantInput(
                    id=existing.id,
                    size="5Y",
                    sku="NEW-SKU",
                    barcode="NEW-BARCODE",
                    unit_price=120,
                    stock=7,
                ),
                VariantInput(size="6Y", sku="SIX", unit_price=130, stock=2),
            ],
        ),
        db=db,
        employee=employee,
    )

    db.expire_all()
    updated = db.get(Product, product.id)
    assert updated is not None
    assert updated.name == "Renamed Tee"
    assert updated.is_online is False

    variants = {variant.size: variant for variant in updated.variants}
    assert set(variants) == {"5Y", "6Y"}
    assert variants["5Y"].id == existing.id
    assert variants["5Y"].stock == 7
    assert variants["5Y"].sku == "NEW-SKU"
    assert float(variants["5Y"].unit_price) == 120.0
    assert variants["6Y"].stock == 2
