from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.deps import ensure_shop_access, require_permission
from app.models import (
    ChannelListing,
    PosSaleLine,
    Product,
    ProductImage,
    ProductVariant,
)
from app.schemas import (
    ProductCreate,
    ProductOut,
    ProductPage,
    ProductSummaryOut,
    ProductUpdate,
)
from app.services import inventory as inv
from app.services.audit import record_audit
from app.services.catalog import apply_moderation, duplicate_skus
from app.services.inventory import default_location_id

router = APIRouter(prefix="/products", tags=["products"])


@router.get("", response_model=ProductPage)
def list_products(
    shop_id: str = Query("s1"),
    q: str = Query("", max_length=120),
    online_only: bool = False,
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    conditions = [Product.shop_id == shop_id, Product.is_not_for_sale.is_(False)]
    if q:
        conditions.append(
            or_(Product.name.ilike(f"%{q}%"), Product.category.ilike(f"%{q}%"))
        )
    if online_only:
        conditions.append(Product.is_online.is_(True))

    total = db.scalar(select(func.count()).select_from(Product).where(*conditions)) or 0
    stmt = (
        select(Product)
        .where(*conditions)
        .options(selectinload(Product.variants), selectinload(Product.images))
        .order_by(Product.name)
        .limit(limit)
        .offset(offset)
    )
    return ProductPage(
        items=list(db.scalars(stmt)),
        total=int(total),
        limit=limit,
        offset=offset,
    )


@router.get("/summary", response_model=ProductSummaryOut)
def product_summary(shop_id: str = Query("s1"), db: Session = Depends(get_db)):
    products = (
        db.scalar(
            select(func.count())
            .select_from(Product)
            .where(
                Product.shop_id == shop_id,
                Product.is_not_for_sale.is_(False),
            )
        )
        or 0
    )
    units, value = db.execute(
        select(
            func.coalesce(func.sum(ProductVariant.stock), 0),
            func.coalesce(func.sum(ProductVariant.stock * Product.unit_price), 0),
        )
        .join(Product, ProductVariant.product_id == Product.id)
        .where(
            Product.shop_id == shop_id,
            Product.is_not_for_sale.is_(False),
        )
    ).one()
    return ProductSummaryOut(
        products=int(products),
        units=int(units),
        inventory_value=float(value),
    )


@router.get("/cross-store", response_model=list[ProductOut])
def cross_store_products(
    q: str = Query("", max_length=120),
    exclude_shop_id: str = Query("s1"),
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Products available at OTHER shops, for cross-store availability lookup."""
    stmt = (
        select(Product)
        .where(
            Product.shop_id != exclude_shop_id,
            Product.is_not_for_sale.is_(False),
        )
        .options(selectinload(Product.variants), selectinload(Product.images))
        .order_by(Product.name)
        .limit(limit)
    )
    if q:
        stmt = stmt.where(
            or_(Product.name.ilike(f"%{q}%"), Product.category.ilike(f"%{q}%"))
        )
    return list(db.scalars(stmt))


@router.get("/barcode/{barcode}", response_model=ProductOut)
def get_product_by_barcode(
    barcode: str,
    shop_id: str = Query("s1"),
    db: Session = Depends(get_db),
):
    product = db.scalar(
        select(Product)
        .join(ProductVariant, ProductVariant.product_id == Product.id)
        .where(
            Product.shop_id == shop_id,
            Product.is_not_for_sale.is_(False),
            ProductVariant.barcode == barcode,
        )
        .options(selectinload(Product.variants), selectinload(Product.images))
        .limit(1)
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Barcode not found in this shop")
    return product


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.get(
        Product,
        product_id,
        options=[selectinload(Product.variants), selectinload(Product.images)],
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.post("", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    employee=Depends(require_permission("products.manage")),
):
    shop_id = employee.shop_id
    if db.scalar(
        select(Product).where(Product.shop_id == shop_id, Product.name == payload.name)
    ):
        raise HTTPException(
            status_code=409, detail="A product with this name already exists"
        )

    dups = duplicate_skus(db, shop_id, [v.sku for v in payload.variants])
    if dups:
        raise HTTPException(
            status_code=409, detail=f"Duplicate SKU(s): {', '.join(sorted(set(dups)))}"
        )

    data = payload.model_dump(exclude={"variants", "images"})
    product = Product(shop_id=shop_id, **data)
    for index, image in enumerate(payload.images):
        product.images.append(
            ProductImage(
                url=image.url,
                alt=image.alt,
                position=image.position if image.position else index,
            )
        )
    for variant in payload.variants:
        product.variants.append(
            ProductVariant(
                size=variant.size,
                sku=variant.sku,
                barcode=variant.barcode,
                unit_price=variant.unit_price,
                stock=variant.stock,
                raw_qty=variant.stock,
            )
        )
    db.add(product)
    db.flush()
    flags = apply_moderation(db, product)
    db.add(ChannelListing(product_id=product.id, channel="kidone", status="draft"))
    record_audit(
        db,
        action="product.create",
        entity_type="product",
        entity_id=str(product.id),
        actor_id=employee.id,
        shop_id=shop_id,
        after={
            "name": product.name,
            "moderation": product.moderation_state,
            "flags": flags,
        },
    )
    db.commit()
    db.refresh(product)
    return product


@router.patch("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    employee=Depends(require_permission("products.manage")),
):
    product = db.get(
        Product,
        product_id,
        options=[selectinload(Product.variants), selectinload(Product.images)],
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    ensure_shop_access(employee, product.shop_id)

    updates = payload.model_dump(exclude_unset=True, exclude={"images", "variants"})
    for key, value in updates.items():
        setattr(product, key, value)
    if payload.images is not None:
        product.images.clear()
        for index, image in enumerate(payload.images):
            product.images.append(
                ProductImage(
                    url=image.url,
                    alt=image.alt,
                    position=image.position if image.position else index,
                )
            )

    if payload.variants is not None:
        location_id = default_location_id(db, product.shop_id)
        existing_by_id = {variant.id: variant for variant in product.variants}
        existing_by_size = {variant.size: variant for variant in product.variants}
        kept_ids: set[int] = set()

        for item in payload.variants:
            if item.id is not None:
                variant = existing_by_id.get(item.id)
            else:
                variant = existing_by_size.get(item.size)

            previous_stock: int | None = None
            if variant is None:
                variant = ProductVariant()
                product.variants.append(variant)
            else:
                kept_ids.add(variant.id)
                previous_stock = variant.stock

            variant.size = item.size
            variant.sku = item.sku
            variant.barcode = item.barcode
            variant.unit_price = item.unit_price
            variant.stock = item.stock
            variant.raw_qty = item.stock

            # Keep the inventory ledger (used by POS) in sync.
            if (
                previous_stock is not None
                and location_id is not None
                and previous_stock != item.stock
            ):
                inv.set_on_hand(
                    db,
                    variant.id,
                    location_id,
                    item.stock,
                    actor_id=employee.id,
                    reason="product edit",
                )

        # Remove variants the user deleted, unless they are referenced by an
        # existing sale (the FK must stay valid for historical invoices).
        for variant in product.variants:
            if variant.id is None or variant.id in kept_ids:
                continue
            referenced = db.scalar(
                select(PosSaleLine.id)
                .where(PosSaleLine.variant_id == variant.id)
                .limit(1)
            )
            if referenced is None:
                db.delete(variant)

    db.flush()
    flags = apply_moderation(db, product)
    record_audit(
        db,
        action="product.update",
        entity_type="product",
        entity_id=str(product.id),
        actor_id=employee.id,
        shop_id=product.shop_id,
        after={
            "fields": list(updates.keys()),
            "moderation": product.moderation_state,
            "flags": flags,
        },
    )
    db.commit()
    db.refresh(product)
    return product
