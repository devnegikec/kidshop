from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

# NOTE: date fields support back-dated invoices; see PosSale.sale_date.

EmailLike = Annotated[
    str,
    StringConstraints(
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
        max_length=255,
        strip_whitespace=True,
        to_lower=True,
    ),
]


class ShopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    area: str
    distance_km: float
    commission_rate: float


class ProductImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    url: str
    alt: str = ""
    position: int = 0


class VariantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    size: str
    barcode: str | None = None
    sku: str | None = None
    stock: int
    raw_qty: int
    unit_price: float


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str
    name: str
    category: str
    description: str
    unit_price: float
    price_with_tax: float
    tax_percent: float
    discount_percent: float
    purchase_price: float
    is_online: bool
    is_not_for_sale: bool
    status: str
    brand: str = ""
    color: str = ""
    age_range: str = ""
    size_system: str = ""
    fit: str = ""
    material: str = ""
    care: str = ""
    occasion: str = ""
    season: str = ""
    gender: str = "unisex"
    safety_info: str = ""
    moderation_state: str = "approved"
    images: list[ProductImageOut] = []
    variants: list[VariantOut] = []


class CustomerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str
    name: str
    phone: str | None = None
    email: str | None = None
    company: str | None = None
    city: str | None = None
    state: str | None = None
    tags: str | None = None
    notes: str | None = None
    opening_balance: float
    net_balance: float
    credit_limit: float
    discount_percent: float
    visits: int
    orders: int
    total_spend: float
    last_visit: datetime | None = None


class CustomerSummaryOut(BaseModel):
    total: int
    repeat_rate: float
    new_this_month: int
    avg_spend: float


class CustomerPage(BaseModel):
    items: list[CustomerOut]
    total: int
    limit: int
    offset: int


class ProductPage(BaseModel):
    items: list[ProductOut]
    total: int
    limit: int
    offset: int


class ProductSummaryOut(BaseModel):
    products: int
    units: int
    inventory_value: float


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    phone: str | None = None
    email: EmailStr | None = None
    notes: str | None = None
    tags: str | None = None


class CustomerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    phone: str | None = None


class EmployeeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str
    name: str
    email: str
    phone: str
    role: str
    permissions: list[str]
    status: str


class EmployeeCreate(BaseModel):
    name: str = Field(min_length=2)
    email: EmailLike
    phone: str = ""
    role: str
    permissions: list[str] = Field(default_factory=list)


class LoginIn(BaseModel):
    email: EmailLike
    password: str = Field(min_length=6)


class TokenOut(BaseModel):
    token: str
    employee: EmployeeOut


class AssistedOrderCreate(BaseModel):
    product_id: int
    referring_shop_id: str
    customer_id: int | None = None


class AssistedOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    reference: str
    product_id: int
    product_name: str
    owning_shop_id: str
    referring_shop_id: str
    fulfilment_shop_id: str
    seller_of_record_shop_id: str
    price: float
    commission_rate: float
    commission_amount: float
    commission_paid_by_shop_id: str
    customer_id: int | None
    status: str


class PosSaleLineIn(BaseModel):
    # Either a catalogue product (product_id) or a free-text custom item.
    product_id: int | None = None
    product_name: str | None = Field(default=None, max_length=255)
    size: str = Field(default="One Size", max_length=60)
    qty: int = Field(ge=1)
    unit_price: float | None = Field(default=None, ge=0)
    discount_type: Literal["fixed", "percentage"] = "fixed"
    discount_value: float = Field(default=0, ge=0)
    # Allow selling when stock is insufficient (out-of-stock / oversell).
    allow_oversell: bool = False

    @model_validator(mode="after")
    def _validate_custom_item(self):
        if self.product_id is None:
            if not (self.product_name or "").strip():
                raise ValueError("Custom items need a product_name")
            if self.unit_price is None:
                raise ValueError("Custom items need a unit_price")
        return self


class PosSalePaymentIn(BaseModel):
    method: str = Field(min_length=1, max_length=24)
    amount: float = Field(gt=0)


class PosSaleCreate(BaseModel):
    customer_id: int | None = None
    # Staff member who gets credit for the sale.
    sales_employee_id: int | None = None
    payment_method: str = Field(default="Cash", min_length=1, max_length=24)
    discount: float = Field(default=0, ge=0)
    discount_type: Literal["fixed", "percentage"] = "fixed"
    discount_value: float | None = Field(default=None, ge=0)
    tax_percent: float = Field(default=5, ge=0, le=100)
    payments: list[PosSalePaymentIn] = Field(default_factory=list)
    # Invoice can be created/edit for a past business date.
    sale_date: date | None = None
    # Order note; intentionally excluded from the customer-facing invoice.
    note: str = Field(default="", max_length=2000)
    # Save as a draft (no stock/customer impact) or complete the sale.
    status: Literal["draft", "completed"] = "completed"
    items: list[PosSaleLineIn] = Field(min_length=1)


class PosSaleLineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    product_id: int | None
    variant_id: int | None
    product_name: str
    size: str
    qty: int
    unit_price: float
    discount_type: str = "fixed"
    discount_value: float = 0
    discount: float = 0
    line_total: float
    returned_qty: int = 0


class PosSaleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    reference: str
    shop_id: str
    customer_id: int | None
    customer_name: str | None = None
    subtotal: float
    discount: float
    discount_type: str = "fixed"
    discount_value: float = 0
    payments: list[dict] = []
    tax: float
    total: float
    payment_method: str
    sale_date: date | None = None
    note: str = ""
    status: str = "completed"
    sold_by_employee_id: int | None = None
    sold_by_name: str | None = None
    sales_employee_id: int | None = None
    sales_person_name: str | None = None
    created_at: datetime
    items_count: int
    lines: list[PosSaleLineOut] = []


class TeamSalesSummaryOut(BaseModel):
    employee_id: int
    name: str
    role: str
    orders: int
    revenue: float
    target_amount: float
    achieved_percent: float
    period: str


class SalesTargetIn(BaseModel):
    employee_id: int
    period: str = Field(pattern=r"^\d{4}-\d{2}$")
    target_amount: float = Field(ge=0)


class SalesTargetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str
    employee_id: int
    period: str
    target_amount: float


class PosSettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    shop_id: str
    allow_cash_refund: bool


class PosSettingUpdate(BaseModel):
    allow_cash_refund: bool


class PosReturnLineIn(BaseModel):
    line_id: int
    qty: int = Field(ge=1)


class PosReturnCreate(BaseModel):
    lines: list[PosReturnLineIn] = Field(min_length=1)
    resolution: Literal["refund", "credit_note", "exchange"]
    # Replacement items when resolution == "exchange".
    exchange_items: list[PosSaleLineIn] = Field(default_factory=list)
    reason: str = Field(default="", max_length=255)
    note: str = Field(default="", max_length=2000)


class PosReturnLineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sale_line_id: int | None
    product_id: int | None
    variant_id: int | None
    product_name: str
    size: str
    qty: int
    unit_price: float
    line_total: float


class PosReturnOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    reference: str
    shop_id: str
    sale_id: int
    customer_id: int | None
    resolution: str
    total: float
    refund_amount: float
    credit_amount: float
    credit_note_reference: str | None
    exchange_sale_id: int | None
    exchange_reference: str | None = None
    reason: str
    note: str
    created_at: datetime
    lines: list[PosReturnLineOut] = []


class PosSalePage(BaseModel):
    items: list[PosSaleOut]
    total: int
    limit: int
    offset: int
    # Sum of invoice totals across the whole filtered range (not just page).
    total_value: float = 0


class ImportErrorItem(BaseModel):
    row: int
    message: str


class ImportReport(BaseModel):
    kind: str
    shop_id: str
    filename: str = ""
    dry_run: bool = False
    rows_read: int = 0
    created: int = 0
    updated: int = 0
    skipped: int = 0
    errors: list[ImportErrorItem] = []
    details: dict[str, int] = {}


class ImportBatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str
    kind: str
    filename: str
    dry_run: bool
    report: dict
    created_at: datetime


# --- Phase A ops schemas ---------------------------------------------------


class AuditEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str | None = None
    actor_id: int | None = None
    action: str
    entity_type: str
    entity_id: str
    before: dict | None = None
    after: dict | None = None
    reason: str | None = None
    created_at: datetime


class EventOutboxOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    topic: str
    payload: dict
    status: str
    attempts: int
    idempotency_key: str | None = None
    last_error: str | None = None
    created_at: datetime


class SizeTaxonomyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    size_system: str
    label: str
    canonical_code: str
    age_min_months: int
    age_max_months: int
    sort_order: int


class FeatureFlagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str
    enabled: bool
    description: str


# --- Phase B seller onboarding schemas -------------------------------------

BusinessType = Literal["store", "multi_location", "brand", "combination"]
FulfillmentOption = Literal["pickup", "ship_from_store"]


class SellerProfileIn(BaseModel):
    business_name: Annotated[
        str, StringConstraints(min_length=1, max_length=160, strip_whitespace=True)
    ]
    business_type: BusinessType = "store"
    contact_email: EmailLike
    contact_phone: Annotated[str, StringConstraints(max_length=32)] = ""
    legal_entity_id: Annotated[str, StringConstraints(max_length=64)] | None = None
    description: Annotated[str, StringConstraints(max_length=500)] = ""


class SellerProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    shop_id: str
    business_name: str
    business_type: str
    contact_email: str
    contact_phone: str
    legal_entity_id: str | None = None
    description: str
    status: str
    payout_status: str
    created_at: datetime
    updated_at: datetime


class SellerRegisterIn(BaseModel):
    business_name: Annotated[
        str, StringConstraints(min_length=1, max_length=160, strip_whitespace=True)
    ]
    business_type: BusinessType = "store"
    owner_name: Annotated[
        str, StringConstraints(min_length=2, max_length=160, strip_whitespace=True)
    ]
    contact_email: EmailLike
    contact_phone: Annotated[str, StringConstraints(max_length=32)] = ""
    password: Annotated[str, StringConstraints(min_length=6, max_length=128)]
    city: Annotated[str, StringConstraints(max_length=120)] = ""
    state: Annotated[str, StringConstraints(max_length=120)] = ""
    postal_code: Annotated[str, StringConstraints(max_length=20)] = ""


class LocationIn(BaseModel):
    name: Annotated[
        str, StringConstraints(min_length=1, max_length=160, strip_whitespace=True)
    ]
    address_line1: Annotated[str, StringConstraints(max_length=255)] = ""
    address_line2: Annotated[str, StringConstraints(max_length=255)] = ""
    city: Annotated[str, StringConstraints(min_length=1, max_length=120)] = ""
    state: Annotated[str, StringConstraints(max_length=120)] = ""
    postal_code: Annotated[str, StringConstraints(min_length=1, max_length=20)] = ""
    country: Annotated[str, StringConstraints(max_length=120)] = "India"
    timezone: str = "Asia/Kolkata"
    fulfillment_options: list[FulfillmentOption] = ["pickup", "ship_from_store"]
    allow_negative_stock: bool = False
    adjustment_approval_threshold: int = Field(default=10, ge=0)

    @field_validator("timezone")
    @classmethod
    def _valid_iana_timezone(cls, value: str) -> str:
        from zoneinfo import ZoneInfo

        try:
            ZoneInfo(value)
        except Exception as exc:  # noqa: BLE001
            raise ValueError(f"Invalid IANA timezone: {value}") from exc
        return value


class LocationUpdate(BaseModel):
    name: Annotated[str, StringConstraints(min_length=1, max_length=160)] | None = None
    address_line1: Annotated[str, StringConstraints(max_length=255)] | None = None
    address_line2: Annotated[str, StringConstraints(max_length=255)] | None = None
    city: Annotated[str, StringConstraints(max_length=120)] | None = None
    state: Annotated[str, StringConstraints(max_length=120)] | None = None
    postal_code: Annotated[str, StringConstraints(max_length=20)] | None = None
    country: Annotated[str, StringConstraints(max_length=120)] | None = None
    timezone: str | None = None
    fulfillment_options: list[FulfillmentOption] | None = None
    allow_negative_stock: bool | None = None
    adjustment_approval_threshold: int | None = Field(default=None, ge=0)
    is_active: bool | None = None


class LocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    shop_id: str
    name: str
    address_line1: str
    address_line2: str
    city: str
    state: str
    postal_code: str
    country: str
    timezone: str
    fulfillment_options: list[str]
    allow_negative_stock: bool
    adjustment_approval_threshold: int
    is_active: bool


class PayoutIn(BaseModel):
    method: Literal["bank", "upi"] = "bank"
    account_name: Annotated[str, StringConstraints(max_length=160)] = ""
    account_number: Annotated[str, StringConstraints(max_length=34)] = ""
    ifsc: Annotated[str, StringConstraints(max_length=16)] = ""
    upi_id: Annotated[str, StringConstraints(max_length=120)] = ""
    gstin: Annotated[str, StringConstraints(max_length=20)] = ""


class PayoutOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    method: str
    account_name: str
    account_number_masked: str
    ifsc: str
    upi_id: str
    gstin: str
    verification_status: str


class OnboardingTaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str
    label: str
    status: str
    blocked_reason: str | None = None
    sort_order: int


class OnboardingOut(BaseModel):
    tasks: list[OnboardingTaskOut]
    completed: int
    total: int
    percent: int


class SellerMeOut(BaseModel):
    profile: SellerProfileOut | None = None
    locations: list[LocationOut] = []
    payout: PayoutOut | None = None
    onboarding: OnboardingOut


# --- Phase C catalog schemas -----------------------------------------------

ChannelName = Literal["kidone", "amazon", "flipkart", "myntra"]


class VariantInput(BaseModel):
    # Optional id lets updates rename a size without deleting/recreating.
    id: int | None = None
    size: Annotated[str, StringConstraints(min_length=1, max_length=60)] = "One Size"
    sku: Annotated[str, StringConstraints(max_length=64)] | None = None
    barcode: Annotated[str, StringConstraints(max_length=64)] | None = None
    unit_price: float = 0
    stock: int = 0


class ProductImageInput(BaseModel):
    url: Annotated[str, StringConstraints(min_length=1, max_length=1024)]
    alt: Annotated[str, StringConstraints(max_length=255)] = ""
    position: int = 0


class ProductCreate(BaseModel):
    name: Annotated[
        str, StringConstraints(min_length=1, max_length=255, strip_whitespace=True)
    ]
    category: Annotated[str, StringConstraints(max_length=255)] = ""
    description: str = ""
    unit_price: float = 0
    price_with_tax: float = 0
    tax_percent: float = 0
    brand: Annotated[str, StringConstraints(max_length=120)] = ""
    color: Annotated[str, StringConstraints(max_length=64)] = ""
    age_range: Annotated[str, StringConstraints(max_length=32)] = ""
    size_system: Annotated[str, StringConstraints(max_length=32)] = ""
    fit: Annotated[str, StringConstraints(max_length=64)] = ""
    material: Annotated[str, StringConstraints(max_length=120)] = ""
    care: Annotated[str, StringConstraints(max_length=255)] = ""
    occasion: Annotated[str, StringConstraints(max_length=64)] = ""
    season: Annotated[str, StringConstraints(max_length=32)] = ""
    gender: Annotated[str, StringConstraints(max_length=16)] = "unisex"
    safety_info: Annotated[str, StringConstraints(max_length=255)] = ""
    variants: list[VariantInput] = []
    images: list[ProductImageInput] = []


class ProductUpdate(BaseModel):
    name: Annotated[str, StringConstraints(min_length=1, max_length=255)] | None = None
    category: Annotated[str, StringConstraints(max_length=255)] | None = None
    description: str | None = None
    unit_price: float | None = None
    price_with_tax: float | None = None
    tax_percent: float | None = None
    purchase_price: float | None = None
    discount_percent: float | None = None
    is_online: bool | None = None
    is_not_for_sale: bool | None = None
    brand: Annotated[str, StringConstraints(max_length=120)] | None = None
    color: Annotated[str, StringConstraints(max_length=64)] | None = None
    age_range: Annotated[str, StringConstraints(max_length=32)] | None = None
    size_system: Annotated[str, StringConstraints(max_length=32)] | None = None
    fit: Annotated[str, StringConstraints(max_length=64)] | None = None
    material: Annotated[str, StringConstraints(max_length=120)] | None = None
    care: Annotated[str, StringConstraints(max_length=255)] | None = None
    occasion: Annotated[str, StringConstraints(max_length=64)] | None = None
    season: Annotated[str, StringConstraints(max_length=32)] | None = None
    gender: Annotated[str, StringConstraints(max_length=16)] | None = None
    safety_info: Annotated[str, StringConstraints(max_length=255)] | None = None
    images: list[ProductImageInput] | None = None
    variants: list[VariantInput] | None = None


class ChannelListingIn(BaseModel):
    status: Literal["draft", "published", "rejected", "error"] | None = None
    overrides: dict = {}


class ChannelListingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    channel: str
    status: str
    overrides: dict
    last_synced_at: datetime | None = None
    error: str | None = None


class ModerationActionIn(BaseModel):
    decision: Literal["approve", "reject"]
    reason: Annotated[str, StringConstraints(max_length=255)] = ""


# --- Phase D inventory schemas ---------------------------------------------


class StockLevelOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    variant_id: int
    location_id: int
    on_hand: int
    reserved: int
    available: int
    damaged: int
    in_transit: int


class StockRowOut(BaseModel):
    variant_id: int
    product_id: int
    product_name: str
    size: str
    sku: str | None = None
    location_id: int
    on_hand: int
    reserved: int
    available: int
    damaged: int
    in_transit: int
    low_stock: bool


class AvailabilityOut(BaseModel):
    variant_id: int
    location_id: int
    on_hand: int
    reserved: int
    available: int


class ReceiveIn(BaseModel):
    variant_id: int
    location_id: int
    qty: int = Field(gt=0)
    reason: Annotated[str, StringConstraints(max_length=255)] = ""


class AdjustIn(BaseModel):
    variant_id: int
    location_id: int
    new_on_hand: int = Field(ge=0)
    reason: Annotated[str, StringConstraints(min_length=1, max_length=255)]


class DamageIn(BaseModel):
    variant_id: int
    location_id: int
    qty: int = Field(gt=0)
    reason: Annotated[str, StringConstraints(max_length=255)] = ""


class TransferIn(BaseModel):
    variant_id: int
    from_location_id: int
    to_location_id: int
    qty: int = Field(gt=0)


class ReserveIn(BaseModel):
    variant_id: int
    location_id: int
    qty: int = Field(gt=0)
    origin: Literal["web", "pos"] = "web"
    order_ref: Annotated[str, StringConstraints(max_length=64)] | None = None
    ttl_minutes: int = Field(default=15, ge=0)


class ReservationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    variant_id: int
    location_id: int
    qty: int
    origin: str
    status: str
    order_ref: str | None = None
    expires_at: datetime | None = None


class LedgerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    variant_id: int
    location_id: int
    event_type: str
    qty_delta: int
    reserved_delta: int
    on_hand_after: int
    reserved_after: int
    available_after: int
    reason: str
    created_at: datetime


class LowStockOut(BaseModel):
    variant_id: int
    location_id: int
    available: int
    threshold: int
    product_name: str = ""
    size: str = ""


class BackfillIn(BaseModel):
    location_id: int
