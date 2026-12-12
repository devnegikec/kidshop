import { z } from "zod";

/**
 * Shared domain schemas.
 *
 * Decisions encoded here:
 * - CRM is a PER-SHOP relationship (`Customer.shopId`).
 * - Cross-sell is an ASSISTED ORDER: the booking (referring) shop is
 *   responsible for pickup & delivery (`fulfilmentShopId`).
 * - The OWNING shop is the seller of record and pays the commission.
 * - The referring shop is an agent earning a referral fee.
 */

export const ShopSchema = z.object({
  id: z.string(),
  name: z.string(),
  area: z.string(),
  distanceKm: z.number().nonnegative(),
  commissionRate: z.number().min(0).max(1),
});
export type Shop = z.infer<typeof ShopSchema>;

export const ProductVariantSchema = z.object({
  size: z.string(),
  stock: z.number().int().nonnegative(),
  barcode: z.string().nullable().optional(),
});
export type ProductVariant = z.infer<typeof ProductVariantSchema>;

export const ProductSchema = z.object({
  id: z.string(),
  shopId: z.string(),
  name: z.string(),
  category: z.string(),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative(),
  sizes: z.array(z.string()).min(1),
  variants: z.array(ProductVariantSchema).default([]),
  emoji: z.string().default("👕"),
});
export type Product = z.infer<typeof ProductSchema>;

/* ------------------------------------------------------------------ */
/* Product management (POS → Products tab)                             */
/* ------------------------------------------------------------------ */

export const ManagedVariantSchema = z.object({
  id: z.number().optional(),
  size: z.string(),
  sku: z.string().nullable().optional(),
  barcode: z.string().nullable().optional(),
  stock: z.number().int(),
  unitPrice: z.number(),
});
export type ManagedVariant = z.infer<typeof ManagedVariantSchema>;

export const ManagedProductSchema = z.object({
  id: z.number(),
  shopId: z.string(),
  name: z.string(),
  category: z.string().default(""),
  description: z.string().default(""),
  unitPrice: z.number().default(0),
  priceWithTax: z.number().default(0),
  taxPercent: z.number().default(0),
  purchasePrice: z.number().default(0),
  isOnline: z.boolean().default(true),
  isNotForSale: z.boolean().default(false),
  status: z.string().default("active"),
  brand: z.string().default(""),
  color: z.string().default(""),
  ageRange: z.string().default(""),
  sizeSystem: z.string().default(""),
  fit: z.string().default(""),
  material: z.string().default(""),
  care: z.string().default(""),
  occasion: z.string().default(""),
  season: z.string().default(""),
  gender: z.string().default("unisex"),
  safetyInfo: z.string().default(""),
  moderationState: z.string().default("approved"),
  variants: z.array(ManagedVariantSchema).default([]),
});
export type ManagedProduct = z.infer<typeof ManagedProductSchema>;

export const VisitSchema = z.object({
  date: z.string(),
  items: z.number().int().nonnegative(),
  amount: z.number().nonnegative(),
});
export type Visit = z.infer<typeof VisitSchema>;

export const CustomerSchema = z.object({
  id: z.string(),
  shopId: z.string(),
  name: z.string(),
  mobile: z.string(),
  visits: z.number().int().nonnegative(),
  lastVisit: z.string(),
  memberSince: z.string(),
  totalSpend: z.number().nonnegative(),
  orders: z.number().int().nonnegative(),
  preferredCategory: z.string(),
  notes: z.string().optional(),
  history: z.array(VisitSchema),
});
export type Customer = z.infer<typeof CustomerSchema>;

export const AssistedOrderStatusSchema = z.enum([
  "booked",
  "picked_up",
  "out_for_delivery",
  "completed",
  "cancelled",
]);
export type AssistedOrderStatus = z.infer<typeof AssistedOrderStatusSchema>;

export const AssistedOrderSchema = z.object({
  id: z.string(),
  productId: z.string(),
  productName: z.string(),
  /** Shop that owns the product & ships/holds it. Seller of record. */
  owningShopId: z.string(),
  /** Shop that booked the assisted order. Agent earning commission. */
  referringShopId: z.string(),
  /** Shop responsible for pickup & delivery (the booking shop — per decision). */
  fulfilmentShopId: z.string(),
  /** Invoicing shop (always the owning shop). */
  sellerOfRecordShopId: z.string(),
  price: z.number().nonnegative(),
  commissionRate: z.number().min(0).max(1),
  commissionAmount: z.number().nonnegative(),
  /** Who pays the commission (owning shop, per decision). */
  commissionPaidByShopId: z.string(),
  customerId: z.string().optional(),
  status: AssistedOrderStatusSchema,
  createdAt: z.string(),
});
export type AssistedOrder = z.infer<typeof AssistedOrderSchema>;

export const CreateAssistedOrderInputSchema = z.object({
  productId: z.string(),
  referringShopId: z.string(),
  customerId: z.string().optional(),
});
export type CreateAssistedOrderInput = z.infer<typeof CreateAssistedOrderInputSchema>;

export const CustomerSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  repeatRate: z.number().min(0).max(100),
  newThisMonth: z.number().int().nonnegative(),
  avgSpend: z.number().nonnegative(),
});
export type CustomerSummary = z.infer<typeof CustomerSummarySchema>;

/* ------------------------------------------------------------------ */
/* Staff, auth & permissions (seller app)                              */
/* ------------------------------------------------------------------ */

export const StaffRoleSchema = z.enum(["store_admin", "manager", "cashier", "inventory"]);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const PermissionSchema = z.enum([
  "pos.billing",
  "orders.manage",
  "inventory.manage",
  "products.manage",
  "reports.view",
  "staff.manage",
  "settings.manage",
]);
export type Permission = z.infer<typeof PermissionSchema>;

export const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  store_admin: [
    "pos.billing",
    "orders.manage",
    "inventory.manage",
    "products.manage",
    "reports.view",
    "staff.manage",
    "settings.manage",
  ],
  manager: [
    "pos.billing",
    "orders.manage",
    "inventory.manage",
    "products.manage",
    "reports.view",
  ],
  cashier: ["pos.billing"],
  inventory: ["inventory.manage", "products.manage"],
};

export const EmployeeStatusSchema = z.enum(["active", "invited", "disabled"]);
export type EmployeeStatus = z.infer<typeof EmployeeStatusSchema>;

export const EmployeeSchema = z.object({
  id: z.string(),
  shopId: z.string(),
  name: z.string(),
  email: z.string().email(),
  phone: z.string(),
  role: StaffRoleSchema,
  permissions: z.array(PermissionSchema),
  status: EmployeeStatusSchema,
  createdAt: z.string(),
});
export type Employee = z.infer<typeof EmployeeSchema>;

export const CreateEmployeeInputSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().min(8, "Enter a valid phone number"),
  role: StaffRoleSchema,
  permissions: z.array(PermissionSchema).min(1, "Select at least one permission"),
});
export type CreateEmployeeInput = z.infer<typeof CreateEmployeeInputSchema>;

export const LoginInputSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const SessionSchema = z.object({
  token: z.string(),
  employee: EmployeeSchema,
});
export type Session = z.infer<typeof SessionSchema>;

export const PosSaleLineSchema = z.object({
  id: z.string(),
  productId: z.string().nullable().optional(),
  productName: z.string(),
  size: z.string(),
  qty: z.number().int().nonnegative(),
  unitPrice: z.number().nonnegative(),
  discountType: z.enum(["fixed", "percentage"]).default("fixed"),
  discountValue: z.number().nonnegative().default(0),
  discount: z.number().nonnegative().default(0),
  lineTotal: z.number().nonnegative(),
  returnedQty: z.number().int().nonnegative().default(0),
});
export type PosSaleLine = z.infer<typeof PosSaleLineSchema>;

export const PosSalePaymentSchema = z.object({
  method: z.string(),
  amount: z.number(),
});
export type PosSalePayment = z.infer<typeof PosSalePaymentSchema>;

export const PosSaleSchema = z.object({
  id: z.string(),
  reference: z.string(),
  shopId: z.string(),
  customerId: z.string().nullable().optional(),
  customerName: z.string().nullable().optional(),
  itemsCount: z.number().int().nonnegative(),
  subtotal: z.number(),
  discount: z.number(),
  discountType: z.enum(["fixed", "percentage"]).default("fixed"),
  discountValue: z.number().default(0),
  payments: z.array(PosSalePaymentSchema).default([]),
  tax: z.number(),
  total: z.number(),
  paymentMethod: z.string(),
  status: z.string().default("completed"),
  saleDate: z.string().nullable().optional(),
  note: z.string().default(""),
  soldByName: z.string().nullable().optional(),
  salesEmployeeId: z.string().nullable().optional(),
  salesPersonName: z.string().nullable().optional(),
  createdAt: z.string(),
  lines: z.array(PosSaleLineSchema).default([]),
});
export type PosSale = z.infer<typeof PosSaleSchema>;

/* ------------------------------------------------------------------ */
/* Seller onboarding & workspace (Phase B)                             */
/* ------------------------------------------------------------------ */

export const BusinessTypeSchema = z.enum([
  "store",
  "multi_location",
  "brand",
  "combination",
]);
export type BusinessType = z.infer<typeof BusinessTypeSchema>;

export const FulfillmentOptionSchema = z.enum(["pickup", "ship_from_store"]);
export type FulfillmentOption = z.infer<typeof FulfillmentOptionSchema>;

export const SellerProfileSchema = z.object({
  shopId: z.string(),
  businessName: z.string(),
  businessType: BusinessTypeSchema,
  contactEmail: z.string(),
  contactPhone: z.string(),
  legalEntityId: z.string().nullable().optional(),
  description: z.string(),
  status: z.string(),
  payoutStatus: z.string(),
});
export type SellerProfile = z.infer<typeof SellerProfileSchema>;

export const SellerLocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  country: z.string(),
  timezone: z.string(),
  fulfillmentOptions: z.array(FulfillmentOptionSchema),
  allowNegativeStock: z.boolean(),
  adjustmentApprovalThreshold: z.number(),
  isActive: z.boolean(),
});
export type SellerLocation = z.infer<typeof SellerLocationSchema>;

export const PayoutInfoSchema = z.object({
  method: z.enum(["bank", "upi"]),
  accountName: z.string(),
  accountNumberMasked: z.string(),
  ifsc: z.string(),
  upiId: z.string(),
  gstin: z.string(),
  verificationStatus: z.string(),
});
export type PayoutInfo = z.infer<typeof PayoutInfoSchema>;

export const OnboardingTaskSchema = z.object({
  key: z.string(),
  label: z.string(),
  status: z.enum(["pending", "done", "blocked"]),
  blockedReason: z.string().nullable().optional(),
  sortOrder: z.number(),
});
export type OnboardingTask = z.infer<typeof OnboardingTaskSchema>;

export const OnboardingSchema = z.object({
  tasks: z.array(OnboardingTaskSchema),
  completed: z.number(),
  total: z.number(),
  percent: z.number(),
});
export type Onboarding = z.infer<typeof OnboardingSchema>;

export const SellerMeSchema = z.object({
  profile: SellerProfileSchema.nullable(),
  locations: z.array(SellerLocationSchema),
  payout: PayoutInfoSchema.nullable(),
  onboarding: OnboardingSchema,
});
export type SellerMe = z.infer<typeof SellerMeSchema>;

/* ------------------------------------------------------------------ */
/* Inventory (Phase D)                                                 */
/* ------------------------------------------------------------------ */

export const StockRowSchema = z.object({
  variantId: z.number(),
  productId: z.number(),
  productName: z.string(),
  size: z.string(),
  sku: z.string().nullable().optional(),
  locationId: z.number(),
  onHand: z.number(),
  reserved: z.number(),
  available: z.number(),
  damaged: z.number(),
  inTransit: z.number(),
  lowStock: z.boolean(),
});
export type StockRow = z.infer<typeof StockRowSchema>;

export const LedgerEntrySchema = z.object({
  id: z.number(),
  variantId: z.number(),
  locationId: z.number(),
  eventType: z.string(),
  qtyDelta: z.number(),
  reservedDelta: z.number(),
  onHandAfter: z.number(),
  reservedAfter: z.number(),
  availableAfter: z.number(),
  reason: z.string(),
  createdAt: z.string(),
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

export const LowStockSchema = z.object({
  variantId: z.number(),
  locationId: z.number(),
  available: z.number(),
  threshold: z.number(),
  productName: z.string().default(""),
  size: z.string().default(""),
});
export type LowStock = z.infer<typeof LowStockSchema>;

