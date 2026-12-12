from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class Shop(Base, TimestampMixin):
    __tablename__ = "shops"

    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    area: Mapped[str] = mapped_column(String(160), default="")
    distance_km: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=Decimal("0"))
    commission_rate: Mapped[Decimal] = mapped_column(
        Numeric(5, 4), default=Decimal("0.08")
    )

    products: Mapped[list["Product"]] = relationship(back_populates="shop")
    customers: Mapped[list["Customer"]] = relationship(back_populates="shop")
    employees: Mapped[list["Employee"]] = relationship(back_populates="shop")


class Product(Base, TimestampMixin):
    __tablename__ = "products"
    __table_args__ = (
        UniqueConstraint("shop_id", "name", name="uq_products_shop_name"),
        Index("ix_products_shop_category", "shop_id", "category"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(255), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"))
    price_with_tax: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0")
    )
    tax_percent: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=Decimal("0"))
    discount_percent: Mapped[Decimal] = mapped_column(
        Numeric(8, 4), default=Decimal("0")
    )
    purchase_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0")
    )
    is_online: Mapped[bool] = mapped_column(Boolean, default=True)
    is_not_for_sale: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(24), default="active")
    legacy_product_name: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Kids-fashion / catalog attributes (Phase C)
    brand: Mapped[str] = mapped_column(String(120), default="")
    color: Mapped[str] = mapped_column(String(64), default="")
    age_range: Mapped[str] = mapped_column(String(32), default="")
    size_system: Mapped[str] = mapped_column(String(32), default="")
    fit: Mapped[str] = mapped_column(String(64), default="")
    material: Mapped[str] = mapped_column(String(120), default="")
    care: Mapped[str] = mapped_column(String(255), default="")
    occasion: Mapped[str] = mapped_column(String(64), default="")
    season: Mapped[str] = mapped_column(String(32), default="")
    gender: Mapped[str] = mapped_column(String(16), default="unisex")
    safety_info: Mapped[str] = mapped_column(String(255), default="")
    # approved | pending | rejected
    moderation_state: Mapped[str] = mapped_column(
        String(16), default="approved", index=True
    )

    shop: Mapped[Shop] = relationship(back_populates="products")
    variants: Mapped[list["ProductVariant"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
    images: Mapped[list["ProductImage"]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
        order_by="ProductImage.position",
    )
    channel_listings: Mapped[list["ChannelListing"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )


class ProductVariant(Base, TimestampMixin):
    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("product_id", "size", name="uq_variants_product_size"),
        Index("ix_variants_barcode", "barcode"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    size: Mapped[str] = mapped_column(String(60), default="One Size")
    barcode: Mapped[str | None] = mapped_column(String(64), nullable=True)
    sku: Mapped[str | None] = mapped_column(String(64), nullable=True)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    raw_qty: Mapped[int] = mapped_column(Integer, default=0)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"))

    product: Mapped[Product] = relationship(back_populates="variants")


class Customer(Base, TimestampMixin):
    __tablename__ = "customers"
    __table_args__ = (
        UniqueConstraint("shop_id", "phone", name="uq_customers_shop_phone"),
        Index("ix_customers_shop_name", "shop_id", "name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    company: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address_line1: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address_line2: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(120), nullable=True)
    pincode: Mapped[str | None] = mapped_column(String(20), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    tags: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    opening_balance: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), default=Decimal("0")
    )
    net_balance: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    credit_limit: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    discount_percent: Mapped[Decimal] = mapped_column(
        Numeric(8, 4), default=Decimal("0")
    )
    visits: Mapped[int] = mapped_column(Integer, default=0)
    orders: Mapped[int] = mapped_column(Integer, default=0)
    total_spend: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    last_visit: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    shop: Mapped[Shop] = relationship(back_populates="customers")
    # NOTE: keep this class unchanged otherwise; contact edits update name/phone.


class Employee(Base, TimestampMixin):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    phone: Mapped[str] = mapped_column(String(24), default="")
    role: Mapped[str] = mapped_column(String(24), nullable=False)
    permissions: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(16), default="invited")
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)

    shop: Mapped[Shop] = relationship(back_populates="employees")


class AssistedOrder(Base, TimestampMixin):
    __tablename__ = "assisted_orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    reference: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    owning_shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id"), nullable=False)
    referring_shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id"), nullable=False
    )
    fulfilment_shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id"), nullable=False
    )
    seller_of_record_shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id"), nullable=False
    )
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"))
    commission_rate: Mapped[Decimal] = mapped_column(
        Numeric(5, 4), default=Decimal("0.08")
    )
    commission_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0")
    )
    commission_paid_by_shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id"), nullable=False
    )
    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.id"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(24), default="booked")


class PosSale(Base, TimestampMixin):
    __tablename__ = "pos_sales"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    reference: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.id"), nullable=True, index=True
    )
    subtotal: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    discount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    discount_type: Mapped[str] = mapped_column(String(16), default="fixed")
    discount_value: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0")
    )
    payments: Mapped[list] = mapped_column(JSON, default=list)
    tax: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    total: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    payment_method: Mapped[str] = mapped_column(String(24), default="Cash")
    # draft | completed. Drafts do not touch stock or customer stats.
    status: Mapped[str] = mapped_column(String(16), default="completed", index=True)
    # Business date of the invoice; may be back-dated. Falls back to created_at.
    sale_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    # Free-text order note. Deliberately NOT printed on the customer invoice.
    note: Mapped[str] = mapped_column(Text, default="")
    sold_by_employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"), nullable=True
    )
    # Salesperson credited with the sale (may differ from the cashier).
    sales_employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"), nullable=True, index=True
    )

    customer: Mapped[Customer | None] = relationship()
    sold_by: Mapped[Employee | None] = relationship(foreign_keys=[sold_by_employee_id])
    sales_person: Mapped[Employee | None] = relationship(
        foreign_keys=[sales_employee_id]
    )
    lines: Mapped[list["PosSaleLine"]] = relationship(
        back_populates="sale", cascade="all, delete-orphan"
    )

    @property
    def customer_name(self) -> str | None:
        return self.customer.name if self.customer else None

    @property
    def sold_by_name(self) -> str | None:
        return self.sold_by.name if self.sold_by else None

    @property
    def sales_person_name(self) -> str | None:
        return self.sales_person.name if self.sales_person else None

    @property
    def items_count(self) -> int:
        return sum(line.qty for line in self.lines)


class PosSaleLine(Base):
    __tablename__ = "pos_sale_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sale_id: Mapped[int] = mapped_column(
        ForeignKey("pos_sales.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # NULL product_id marks a free-text / ad-hoc line item added at the counter.
    product_id: Mapped[int | None] = mapped_column(
        ForeignKey("products.id"), nullable=True
    )
    variant_id: Mapped[int | None] = mapped_column(
        ForeignKey("product_variants.id"), nullable=True
    )
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    size: Mapped[str] = mapped_column(String(60), default="One Size")
    qty: Mapped[int] = mapped_column(Integer, default=1)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"))
    discount_type: Mapped[str] = mapped_column(String(16), default="fixed")
    discount_value: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0")
    )
    discount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    line_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    # Portion of qty actually deducted from stock (0 for out-of-stock/custom).
    stock_qty: Mapped[int] = mapped_column(Integer, default=0)
    # Total quantity already returned against this line.
    returned_qty: Mapped[int] = mapped_column(Integer, default=0)

    sale: Mapped[PosSale] = relationship(back_populates="lines")


class SalesTarget(Base, TimestampMixin):
    """Monthly revenue target for a salesperson (one row per employee/month)."""

    __tablename__ = "sales_targets"
    __table_args__ = (
        UniqueConstraint("shop_id", "employee_id", "period", name="uq_sales_target"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # YYYY-MM
    period: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    target_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))


class PosSetting(Base, TimestampMixin):
    """Per-shop POS policy switches."""

    __tablename__ = "pos_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    # When false, refunds must be issued as store credit instead of cash.
    allow_cash_refund: Mapped[bool] = mapped_column(Boolean, default=False)


class PosReturn(Base, TimestampMixin):
    """A customer return with refund, store credit or exchange settlement."""

    __tablename__ = "pos_returns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    reference: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sale_id: Mapped[int] = mapped_column(
        ForeignKey("pos_sales.id", ondelete="CASCADE"), nullable=False, index=True
    )
    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.id"), nullable=True
    )
    # refund | credit_note | exchange
    resolution: Mapped[str] = mapped_column(String(16), nullable=False)
    total: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    refund_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    credit_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    credit_note_reference: Mapped[str | None] = mapped_column(String(24), nullable=True)
    exchange_sale_id: Mapped[int | None] = mapped_column(
        ForeignKey("pos_sales.id"), nullable=True
    )
    reason: Mapped[str] = mapped_column(String(255), default="")
    note: Mapped[str] = mapped_column(Text, default="")
    processed_by_employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"), nullable=True
    )

    exchange_sale: Mapped[PosSale | None] = relationship(
        foreign_keys=[exchange_sale_id]
    )
    lines: Mapped[list["PosReturnLine"]] = relationship(
        back_populates="return_record", cascade="all, delete-orphan"
    )

    @property
    def exchange_reference(self) -> str | None:
        return self.exchange_sale.reference if self.exchange_sale else None


class PosReturnLine(Base):
    __tablename__ = "pos_return_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    return_id: Mapped[int] = mapped_column(
        ForeignKey("pos_returns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sale_line_id: Mapped[int | None] = mapped_column(
        ForeignKey("pos_sale_lines.id"), nullable=True
    )
    product_id: Mapped[int | None] = mapped_column(
        ForeignKey("products.id"), nullable=True
    )
    variant_id: Mapped[int | None] = mapped_column(
        ForeignKey("product_variants.id"), nullable=True
    )
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    size: Mapped[str] = mapped_column(String(60), default="One Size")
    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"))
    line_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    return_record: Mapped[PosReturn] = relationship(back_populates="lines")


class ImportBatch(Base, TimestampMixin):
    __tablename__ = "import_batches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id"), nullable=False, index=True
    )
    kind: Mapped[str] = mapped_column(String(24), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), default="")
    dry_run: Mapped[bool] = mapped_column(Boolean, default=False)
    report: Mapped[dict] = mapped_column(JSON, default=dict)


# ---------------------------------------------------------------------------
# Phase A — shared foundation
# ---------------------------------------------------------------------------


class SellerLocation(Base, TimestampMixin):
    """A physical fulfilment location for a seller.

    For the MVP a ``Shop`` acts as the seller account; locations hang off it so
    inventory, POS registers and fulfilment can be scoped per location.
    """

    __tablename__ = "seller_locations"
    __table_args__ = (
        UniqueConstraint("shop_id", "name", name="uq_locations_shop_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    address_line1: Mapped[str] = mapped_column(String(255), default="")
    address_line2: Mapped[str] = mapped_column(String(255), default="")
    city: Mapped[str] = mapped_column(String(120), default="")
    state: Mapped[str] = mapped_column(String(120), default="")
    postal_code: Mapped[str] = mapped_column(String(20), default="")
    country: Mapped[str] = mapped_column(String(120), default="India")
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata")
    # e.g. ["pickup", "ship_from_store"]
    fulfillment_options: Mapped[list] = mapped_column(JSON, default=list)
    allow_negative_stock: Mapped[bool] = mapped_column(Boolean, default=False)
    adjustment_approval_threshold: Mapped[int] = mapped_column(Integer, default=10)
    low_stock_threshold: Mapped[int] = mapped_column(Integer, default=3)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    shop: Mapped[Shop] = relationship()


class AuditEvent(Base):
    """Immutable audit trail entry (FR-X-3). Append-only, no updated_at."""

    __tablename__ = "audit_events"
    __table_args__ = (Index("ix_audit_entity", "entity_type", "entity_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    actor_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)
    before: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    after: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class EventOutbox(Base, TimestampMixin):
    """Transactional outbox for async, idempotent cross-boundary events (FR-X-4)."""

    __tablename__ = "event_outbox"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    topic: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    # pending | processing | done | failed | dlq
    status: Mapped[str] = mapped_column(String(16), default="pending", index=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    idempotency_key: Mapped[str | None] = mapped_column(
        String(128), nullable=True, unique=True
    )
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)


class IdempotencyKey(Base, TimestampMixin):
    """Dedupes client-supplied mutating requests (FR-X-4)."""

    __tablename__ = "idempotency_keys"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    scope: Mapped[str] = mapped_column(String(64), default="")
    # in_progress | completed | failed
    status: Mapped[str] = mapped_column(String(16), default="in_progress")
    response: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class SizeTaxonomy(Base, TimestampMixin):
    """Normalised kids size system + label→canonical mapping (FR-X-5)."""

    __tablename__ = "size_taxonomy"
    __table_args__ = (
        UniqueConstraint("size_system", "label", name="uq_size_system_label"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    size_system: Mapped[str] = mapped_column(String(32), nullable=False)
    label: Mapped[str] = mapped_column(String(32), nullable=False)
    canonical_code: Mapped[str] = mapped_column(String(32), nullable=False)
    age_min_months: Mapped[int] = mapped_column(Integer, default=0)
    age_max_months: Mapped[int] = mapped_column(Integer, default=0)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class FeatureFlag(Base, TimestampMixin):
    """Simple feature flags for phased rollout (e.g. external channels)."""

    __tablename__ = "feature_flags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    description: Mapped[str] = mapped_column(String(255), default="")


# ---------------------------------------------------------------------------
# Phase B — seller onboarding & workspace
# ---------------------------------------------------------------------------


class SellerProfile(Base, TimestampMixin):
    """Business profile for a seller (1:1 with ``Shop`` for the MVP)."""

    __tablename__ = "seller_profiles"

    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), primary_key=True
    )
    business_name: Mapped[str] = mapped_column(String(160), nullable=False)
    # store | multi_location | brand | combination
    business_type: Mapped[str] = mapped_column(String(32), default="store")
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(32), default="")
    legal_entity_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    description: Mapped[str] = mapped_column(String(500), default="")
    # pending | active | suspended
    status: Mapped[str] = mapped_column(String(16), default="pending")
    # unverified | verified | tbd
    payout_status: Mapped[str] = mapped_column(String(16), default="unverified")

    shop: Mapped[Shop] = relationship()


class PayoutProfile(Base, TimestampMixin):
    """Payout & tax placeholders (FR-SO-3). Only masked account numbers stored."""

    __tablename__ = "payout_profiles"

    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), primary_key=True
    )
    # bank | upi
    method: Mapped[str] = mapped_column(String(16), default="bank")
    account_name: Mapped[str] = mapped_column(String(160), default="")
    account_number_masked: Mapped[str] = mapped_column(String(32), default="")
    ifsc: Mapped[str] = mapped_column(String(16), default="")
    upi_id: Mapped[str] = mapped_column(String(120), default="")
    gstin: Mapped[str] = mapped_column(String(20), default="")
    # unverified | verified | tbd
    verification_status: Mapped[str] = mapped_column(String(16), default="unverified")


class OnboardingTask(Base, TimestampMixin):
    """Progress/gating tasks for a seller (FR-SO-5)."""

    __tablename__ = "onboarding_tasks"
    __table_args__ = (
        UniqueConstraint("shop_id", "key", name="uq_onboarding_shop_key"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shop_id: Mapped[str] = mapped_column(
        ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    key: Mapped[str] = mapped_column(String(32), nullable=False)
    label: Mapped[str] = mapped_column(String(120), default="")
    # pending | done | blocked
    status: Mapped[str] = mapped_column(String(16), default="pending")
    blocked_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


# ---------------------------------------------------------------------------
# Phase C — catalog & product information
# ---------------------------------------------------------------------------


class ProductImage(Base, TimestampMixin):
    __tablename__ = "product_images"
    __table_args__ = (
        UniqueConstraint("product_id", "position", name="uq_product_image_position"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    url: Mapped[str] = mapped_column(String(1024), nullable=False)
    alt: Mapped[str] = mapped_column(String(255), default="")
    position: Mapped[int] = mapped_column(Integer, default=0)

    product: Mapped[Product] = relationship(back_populates="images")


class ChannelListing(Base, TimestampMixin):
    """Canonical product + per-channel overrides (FR-CAT-3)."""

    __tablename__ = "channel_listings"
    __table_args__ = (
        UniqueConstraint("product_id", "channel", name="uq_channel_listing"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # kidone | amazon | flipkart | myntra
    channel: Mapped[str] = mapped_column(String(32), default="kidone")
    # draft | published | rejected | error
    status: Mapped[str] = mapped_column(String(16), default="draft")
    overrides: Mapped[dict] = mapped_column(JSON, default=dict)
    last_synced_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    error: Mapped[str | None] = mapped_column(String(255), nullable=True)

    product: Mapped[Product] = relationship(back_populates="channel_listings")


class ModerationReview(Base):
    __tablename__ = "moderation_reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # approved | rejected
    state: Mapped[str] = mapped_column(String(16), nullable=False)
    reviewer_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reason: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


# ---------------------------------------------------------------------------
# Phase D — omnichannel POS & inventory
# ---------------------------------------------------------------------------


class StockLevel(Base, TimestampMixin):
    """Materialised on-hand/reserved per variant per location (derived from ledger)."""

    __tablename__ = "stock_levels"
    __table_args__ = (
        UniqueConstraint("variant_id", "location_id", name="uq_stock_variant_location"),
        Index("ix_stock_level_location", "location_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    location_id: Mapped[int] = mapped_column(
        ForeignKey("seller_locations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    on_hand: Mapped[int] = mapped_column(Integer, default=0)
    reserved: Mapped[int] = mapped_column(Integer, default=0)
    damaged: Mapped[int] = mapped_column(Integer, default=0)
    in_transit: Mapped[int] = mapped_column(Integer, default=0)

    @property
    def available(self) -> int:
        return self.on_hand - self.reserved


class InventoryLedger(Base):
    """Append-only inventory events with resulting snapshots (FR-INV-1)."""

    __tablename__ = "inventory_ledger"
    __table_args__ = (Index("ix_ledger_variant_location", "variant_id", "location_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    location_id: Mapped[int] = mapped_column(
        ForeignKey("seller_locations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # opening | receipt | sale | reservation | release | adjustment | transfer | damage | return
    event_type: Mapped[str] = mapped_column(String(24), nullable=False)
    qty_delta: Mapped[int] = mapped_column(Integer, default=0)
    reserved_delta: Mapped[int] = mapped_column(Integer, default=0)
    on_hand_after: Mapped[int] = mapped_column(Integer, default=0)
    reserved_after: Mapped[int] = mapped_column(Integer, default=0)
    available_after: Mapped[int] = mapped_column(Integer, default=0)
    reason: Mapped[str] = mapped_column(String(255), default="")
    actor_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ref_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ref_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Reservation(Base, TimestampMixin):
    """Temporary hold on available stock (FR-INV-2)."""

    __tablename__ = "reservations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    location_id: Mapped[int] = mapped_column(
        ForeignKey("seller_locations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    # web | pos
    origin: Mapped[str] = mapped_column(String(8), default="web")
    # active | released | consumed | expired
    status: Mapped[str] = mapped_column(String(16), default="active", index=True)
    order_ref: Mapped[str | None] = mapped_column(String(64), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
