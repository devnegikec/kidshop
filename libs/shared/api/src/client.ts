import {
  AssistedOrderSchema,
  CreateAssistedOrderInputSchema,
  CreateEmployeeInputSchema,
  CustomerSchema,
  EmployeeSchema,
  LoginInputSchema,
  ManagedProductSchema,
  PosSaleSchema,
  ProductSchema,
  LedgerEntrySchema,
  LowStockSchema,
  StockRowSchema,
  PayoutInfoSchema,
  SellerLocationSchema,
  SellerMeSchema,
  SellerProfileSchema,
  SessionSchema,
  ShopSchema,
  type AssistedOrder,
  type CreateAssistedOrderInput,
  type CreateEmployeeInput,
  type Customer,
  type Employee,
  type EmployeeStatus,
  type LoginInput,
  type Permission,
  type ManagedProduct,
  type PosSale,
  type Product,
  type BusinessType,
  type FulfillmentOption,
  type LedgerEntry,
  type LowStock,
  type StockRow,
  type PayoutInfo,
  type SellerLocation,
  type SellerMe,
  type SellerProfile,
  type Session,
  type Shop,
} from "@shopkid/schemas";
import { apiRequest } from "./http";

/* Backend DTOs (snake_case) */
interface ApiShop {
  id: string;
  name: string;
  area: string;
  distance_km: number;
  commission_rate: number;
}

interface ApiVariant {
  id: number;
  size: string;
  barcode: string | null;
  sku: string | null;
  stock: number;
  raw_qty: number;
  unit_price: number;
}

interface ApiProduct {
  id: number;
  shop_id: string;
  name: string;
  category: string;
  description: string;
  unit_price: number;
  price_with_tax: number;
  tax_percent: number;
  discount_percent: number;
  purchase_price: number;
  is_online: boolean;
  is_not_for_sale: boolean;
  status: string;
  brand?: string;
  color?: string;
  age_range?: string;
  size_system?: string;
  fit?: string;
  material?: string;
  care?: string;
  occasion?: string;
  season?: string;
  gender?: string;
  safety_info?: string;
  moderation_state?: string;
  variants: ApiVariant[];
}

interface ApiCustomer {
  id: number;
  shop_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  city: string | null;
  state: string | null;
  tags: string | null;
  notes: string | null;
  opening_balance: number;
  net_balance: number;
  credit_limit: number;
  discount_percent: number;
  visits: number;
  orders: number;
  total_spend: number;
  last_visit: string | null;
}

interface ApiCustomerSummary {
  total: number;
  repeat_rate: number;
  new_this_month: number;
  avg_spend: number;
}

interface ApiProductSummary {
  products: number;
  units: number;
  inventory_value: number;
}

interface ApiPage<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreatePosSaleItem {
  productId?: string;
  productName?: string;
  size: string;
  qty: number;
  unitPrice?: number;
  discountType?: "fixed" | "percentage";
  discountValue?: number;
  allowOversell?: boolean;
}

export interface CreatePosSaleInput {
  customerId?: string;
  salesEmployeeId?: string;
  status?: "draft" | "completed";
  paymentMethod: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  taxPercent?: number;
  saleDate?: string;
  note?: string;
  payments: { method: string; amount: number }[];
  items: CreatePosSaleItem[];
}

interface ApiPosSaleLine {
  id: number;
  product_id: number | null;
  variant_id: number | null;
  product_name: string;
  size: string;
  qty: number;
  unit_price: number;
  discount_type: string;
  discount_value: number;
  discount: number;
  line_total: number;
  returned_qty: number;
}

interface ApiPosSale {
  id: number;
  reference: string;
  shop_id: string;
  customer_id: number | null;
  customer_name: string | null;
  subtotal: number;
  discount: number;
  discount_type: string;
  discount_value: number;
  payments: { method: string; amount: number }[];
  tax: number;
  total: number;
  payment_method: string;
  status: string;
  sale_date: string | null;
  note: string;
  sold_by_employee_id: number | null;
  sold_by_name: string | null;
  sales_employee_id: number | null;
  sales_person_name: string | null;
  created_at: string;
  items_count: number;
  lines: ApiPosSaleLine[];
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface PosSalePage extends Page<PosSale> {
  /** Sum of totals across the whole filtered range. */
  totalValue: number;
}

interface ApiEmployee {
  id: number;
  shop_id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  permissions: string[];
  status: string;
}

interface ApiAssistedOrder {
  id: number;
  reference: string;
  product_id: number;
  product_name: string;
  owning_shop_id: string;
  referring_shop_id: string;
  fulfilment_shop_id: string;
  seller_of_record_shop_id: string;
  price: number;
  commission_rate: number;
  commission_amount: number;
  commission_paid_by_shop_id: string;
  customer_id: number | null;
  status: string;
}

const EMOJI_BY_CATEGORY: Record<string, string> = {
  birthday: "🎂",
  girls: "👗",
  boys: "👕",
  baby: "🧸",
  ethnic: "🪔",
  festive: "✨",
  casual: "👖",
  accessories: "🎀",
};

function mapShop(shop: ApiShop): Shop {
  return ShopSchema.parse({
    id: shop.id,
    name: shop.name,
    area: shop.area,
    distanceKm: shop.distance_km,
    commissionRate: shop.commission_rate,
  });
}

function mapProduct(product: ApiProduct): Product {
  const variants = product.variants ?? [];
  const sizes = variants.map((v) => v.size).filter(Boolean);
  const stock = variants.reduce((total, v) => total + Math.max(v.stock, 0), 0);
  const category = product.category || "misc";
  return ProductSchema.parse({
    id: String(product.id),
    shopId: product.shop_id,
    name: product.name,
    category,
    price: product.unit_price,
    stock,
    sizes: sizes.length ? sizes : ["One Size"],
    variants: variants.map((v) => ({
      size: v.size,
      stock: Math.max(v.stock, 0),
      barcode: v.barcode,
    })),
    emoji: EMOJI_BY_CATEGORY[category] ?? "👕",
  });
}

function mapCustomer(customer: ApiCustomer): Customer {
  return CustomerSchema.parse({
    id: String(customer.id),
    shopId: customer.shop_id,
    name: customer.name,
    mobile: customer.phone ?? "",
    visits: customer.visits,
    lastVisit: customer.last_visit ?? "",
    memberSince: "",
    totalSpend: customer.total_spend,
    orders: customer.orders,
    preferredCategory: customer.tags ?? "",
    notes: customer.notes ?? undefined,
    history: [],
  });
}

function mapEmployee(employee: ApiEmployee): Employee {
  return EmployeeSchema.parse({
    id: String(employee.id),
    shopId: employee.shop_id,
    name: employee.name,
    email: employee.email,
    phone: employee.phone,
    role: employee.role,
    permissions: employee.permissions as Permission[],
    status: employee.status,
    createdAt: "",
  });
}

function mapAssistedOrder(order: ApiAssistedOrder): AssistedOrder {
  return AssistedOrderSchema.parse({
    id: order.reference || String(order.id),
    productId: String(order.product_id),
    productName: order.product_name,
    owningShopId: order.owning_shop_id,
    referringShopId: order.referring_shop_id,
    fulfilmentShopId: order.fulfilment_shop_id,
    sellerOfRecordShopId: order.seller_of_record_shop_id,
    price: order.price,
    commissionRate: order.commission_rate,
    commissionAmount: order.commission_amount,
    commissionPaidByShopId: order.commission_paid_by_shop_id,
    customerId: order.customer_id === null ? undefined : String(order.customer_id),
    status: order.status as AssistedOrder["status"],
    createdAt: "",
  });
}

/* ----------------------------- Queries ----------------------------- */

export async function fetchShops(): Promise<Shop[]> {
  const shops = await apiRequest<ApiShop[]>("/shops");
  return shops.map(mapShop);
}

export async function fetchProducts(
  shopId: string,
  q = "",
  page = 1,
  pageSize = 30,
): Promise<Page<Product>> {
  const params = new URLSearchParams({
    shop_id: shopId,
    limit: String(pageSize),
    offset: String((page - 1) * pageSize),
  });
  if (q.trim()) params.set("q", q.trim());
  const response = await apiRequest<ApiPage<ApiProduct>>(
    `/products?${params.toString()}`,
  );
  return { ...response, items: response.items.map(mapProduct) };
}

/* ---------------------- Product management ---------------------- */

export interface ManagedVariantInput {
  id?: number;
  size: string;
  sku?: string | null;
  barcode?: string | null;
  stock: number;
  unitPrice: number;
}

export interface UpdateManagedProductInput {
  name: string;
  category: string;
  description: string;
  unitPrice: number;
  priceWithTax: number;
  taxPercent: number;
  isOnline: boolean;
  isNotForSale: boolean;
  brand: string;
  color: string;
  ageRange: string;
  sizeSystem: string;
  fit: string;
  material: string;
  care: string;
  occasion: string;
  season: string;
  gender: string;
  safetyInfo: string;
  variants: ManagedVariantInput[];
}

export interface ImportReport {
  kind: string;
  shop_id: string;
  filename: string;
  dry_run: boolean;
  rows_read: number;
  created: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
  details: Record<string, number>;
}

function mapManagedProduct(product: ApiProduct): ManagedProduct {
  return ManagedProductSchema.parse({
    id: product.id,
    shopId: product.shop_id,
    name: product.name,
    category: product.category,
    description: product.description,
    unitPrice: product.unit_price,
    priceWithTax: product.price_with_tax,
    taxPercent: product.tax_percent,
    purchasePrice: product.purchase_price,
    isOnline: product.is_online,
    isNotForSale: product.is_not_for_sale,
    status: product.status,
    brand: product.brand ?? "",
    color: product.color ?? "",
    ageRange: product.age_range ?? "",
    sizeSystem: product.size_system ?? "",
    fit: product.fit ?? "",
    material: product.material ?? "",
    care: product.care ?? "",
    occasion: product.occasion ?? "",
    season: product.season ?? "",
    gender: product.gender ?? "unisex",
    safetyInfo: product.safety_info ?? "",
    moderationState: product.moderation_state ?? "approved",
    variants: (product.variants ?? []).map((variant) => ({
      id: variant.id,
      size: variant.size,
      sku: variant.sku,
      barcode: variant.barcode,
      stock: variant.stock,
      unitPrice: variant.unit_price,
    })),
  });
}

export async function fetchManagedProducts(
  shopId: string,
  q = "",
  page = 1,
  pageSize = 25,
): Promise<Page<ManagedProduct>> {
  const params = new URLSearchParams({
    shop_id: shopId,
    limit: String(pageSize),
    offset: String((page - 1) * pageSize),
  });
  if (q.trim()) params.set("q", q.trim());
  const response = await apiRequest<ApiPage<ApiProduct>>(
    `/products?${params.toString()}`,
  );
  return { ...response, items: response.items.map(mapManagedProduct) };
}

export async function updateManagedProduct(
  productId: number,
  input: UpdateManagedProductInput,
): Promise<ManagedProduct> {
  const product = await apiRequest<ApiProduct>(`/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify({
      name: input.name,
      category: input.category,
      description: input.description,
      unit_price: input.unitPrice,
      price_with_tax: input.priceWithTax,
      tax_percent: input.taxPercent,
      is_online: input.isOnline,
      is_not_for_sale: input.isNotForSale,
      brand: input.brand,
      color: input.color,
      age_range: input.ageRange,
      size_system: input.sizeSystem,
      fit: input.fit,
      material: input.material,
      care: input.care,
      occasion: input.occasion,
      season: input.season,
      gender: input.gender,
      safety_info: input.safetyInfo,
      variants: input.variants.map((variant) => ({
        id: variant.id,
        size: variant.size,
        sku: variant.sku || null,
        barcode: variant.barcode || null,
        stock: variant.stock,
        unit_price: variant.unitPrice,
      })),
    }),
  });
  return mapManagedProduct(product);
}

export async function importProductsFile(
  shopId: string,
  file: File,
  dryRun = false,
): Promise<ImportReport> {
  const form = new FormData();
  form.append("file", file);
  const params = new URLSearchParams({
    shop_id: shopId,
    dry_run: String(dryRun),
  });
  return apiRequest<ImportReport>(`/imports/products?${params.toString()}`, {
    method: "POST",
    body: form,
  });
}

export async function fetchCustomers(
  shopId: string,
  q = "",
  page = 1,
  pageSize = 50,
): Promise<Page<Customer>> {
  const params = new URLSearchParams({
    shop_id: shopId,
    limit: String(pageSize),
    offset: String((page - 1) * pageSize),
  });
  if (q.trim()) params.set("q", q.trim());
  const response = await apiRequest<ApiPage<ApiCustomer>>(
    `/customers?${params.toString()}`,
  );
  return { ...response, items: response.items.map(mapCustomer) };
}

export async function fetchCustomerSummary(shopId: string) {
  const summary = await apiRequest<ApiCustomerSummary>(
    `/customers/summary?shop_id=${encodeURIComponent(shopId)}`,
  );
  return {
    total: summary.total,
    repeatRate: summary.repeat_rate,
    newThisMonth: summary.new_this_month,
    avgSpend: summary.avg_spend,
  };
}

export async function fetchProductSummary(shopId: string) {
  const summary = await apiRequest<ApiProductSummary>(
    `/products/summary?shop_id=${encodeURIComponent(shopId)}`,
  );
  return {
    products: summary.products,
    units: summary.units,
    inventoryValue: summary.inventory_value,
  };
}

export async function fetchCrossStoreAvailability(
  query: string,
  excludeShopId: string,
): Promise<Product[]> {
  const params = new URLSearchParams({ exclude_shop_id: excludeShopId, limit: "100" });
  if (query.trim()) params.set("q", query.trim());
  const products = await apiRequest<ApiProduct[]>(
    `/products/cross-store?${params.toString()}`,
  );
  return products.map(mapProduct);
}

export async function fetchAssistedOrders(referringShopId: string): Promise<AssistedOrder[]> {
  const orders = await apiRequest<ApiAssistedOrder[]>(
    `/assisted-orders?shop_id=${encodeURIComponent(referringShopId)}`,
  );
  return orders.map(mapAssistedOrder);
}

/* ---------------------------- Mutations ---------------------------- */

export async function login(rawInput: LoginInput): Promise<Session> {
  const input = LoginInputSchema.parse(rawInput);
  const response = await apiRequest<{ token: string; employee: ApiEmployee }>(
    "/auth/login",
    { method: "POST", body: JSON.stringify(input) },
  );
  return SessionSchema.parse({
    token: response.token,
    employee: mapEmployee(response.employee),
  });
}

export async function createAssistedOrder(
  rawInput: CreateAssistedOrderInput,
): Promise<AssistedOrder> {
  const input = CreateAssistedOrderInputSchema.parse(rawInput);
  const order = await apiRequest<ApiAssistedOrder>("/assisted-orders", {
    method: "POST",
    body: JSON.stringify({
      product_id: Number(input.productId),
      referring_shop_id: input.referringShopId,
      customer_id: input.customerId ? Number(input.customerId) : undefined,
    }),
  });
  return mapAssistedOrder(order);
}

export async function fetchStaff(shopId: string): Promise<Employee[]> {
  const staff = await apiRequest<ApiEmployee[]>(
    `/staff?shop_id=${encodeURIComponent(shopId)}`,
  );
  return staff.map(mapEmployee);
}

export async function createEmployee(
  _shopId: string,
  rawInput: CreateEmployeeInput,
): Promise<Employee> {
  const input = CreateEmployeeInputSchema.parse(rawInput);
  const employee = await apiRequest<ApiEmployee>("/staff", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return mapEmployee(employee);
}

export async function updateEmployeeStatus(
  _shopId: string,
  employeeId: string,
  status: EmployeeStatus,
): Promise<Employee> {
  const employee = await apiRequest<ApiEmployee>(
    `/staff/${employeeId}/status?status=${encodeURIComponent(status)}`,
    { method: "PATCH" },
  );
  return mapEmployee(employee);
}

/* ------------------------- POS sales & barcode ------------------------- */

function mapPosSale(sale: ApiPosSale): PosSale {
  return PosSaleSchema.parse({
    id: String(sale.id),
    reference: sale.reference,
    shopId: sale.shop_id,
    customerId: sale.customer_id === null ? null : String(sale.customer_id),
    customerName: sale.customer_name,
    itemsCount: sale.items_count,
    subtotal: sale.subtotal,
    discount: sale.discount,
    discountType: sale.discount_type === "percentage" ? "percentage" : "fixed",
    discountValue: sale.discount_value,
    payments: sale.payments ?? [],
    tax: sale.tax,
    total: sale.total,
    paymentMethod: sale.payment_method,
    status: sale.status ?? "completed",
    saleDate: sale.sale_date,
    note: sale.note ?? "",
    soldByName: sale.sold_by_name,
    salesEmployeeId:
      sale.sales_employee_id === null || sale.sales_employee_id === undefined
        ? null
        : String(sale.sales_employee_id),
    salesPersonName: sale.sales_person_name,
    createdAt: sale.created_at,
    lines: (sale.lines ?? []).map((line) => ({
      id: String(line.id),
      productId: line.product_id === null ? null : String(line.product_id),
      productName: line.product_name,
      size: line.size,
      qty: line.qty,
      unitPrice: line.unit_price,
      discountType: line.discount_type === "percentage" ? "percentage" : "fixed",
      discountValue: line.discount_value,
      discount: line.discount,
      lineTotal: line.line_total,
      returnedQty: line.returned_qty ?? 0,
    })),
  });
}

export async function fetchProductByBarcode(
  shopId: string,
  barcode: string,
): Promise<Product> {
  const product = await apiRequest<ApiProduct>(
    `/products/barcode/${encodeURIComponent(barcode)}?shop_id=${encodeURIComponent(shopId)}`,
  );
  return mapProduct(product);
}

export async function createCustomer(
  shopId: string,
  input: { name: string; phone?: string; email?: string },
): Promise<Customer> {
  const customer = await apiRequest<ApiCustomer>(
    `/customers?shop_id=${encodeURIComponent(shopId)}`,
    { method: "POST", body: JSON.stringify(input) },
  );
  return mapCustomer(customer);
}

export async function fetchPosSales(
  shopId: string,
  dateFrom?: string,
  dateTo?: string,
  page = 1,
  pageSize = 25,
  status: "draft" | "completed" = "completed",
): Promise<PosSalePage> {
  const params = new URLSearchParams({
    shop_id: shopId,
    limit: String(pageSize),
    offset: String((page - 1) * pageSize),
    status,
  });
  if (dateFrom) params.set("from", dateFrom);
  if (dateTo) params.set("to", dateTo);
  const response = await apiRequest<ApiPage<ApiPosSale> & { total_value?: number }>(
    `/pos-sales?${params.toString()}`,
  );
  return {
    ...response,
    totalValue: response.total_value ?? 0,
    items: response.items.map(mapPosSale),
  };
}

function posSaleBody(input: CreatePosSaleInput) {
  return {
    customer_id: input.customerId ? Number(input.customerId) : undefined,
    sales_employee_id: input.salesEmployeeId
      ? Number(input.salesEmployeeId)
      : undefined,
    payment_method: input.paymentMethod,
    status: input.status ?? "completed",
    discount_type: input.discountType,
    discount_value: input.discountValue,
    sale_date: input.saleDate,
    note: input.note ?? "",
    payments: input.payments.map((payment) => ({
      method: payment.method,
      amount: payment.amount,
    })),
    tax_percent: input.taxPercent ?? 5,
    items: input.items.map((item) => ({
      product_id: item.productId ? Number(item.productId) : undefined,
      product_name: item.productName,
      size: item.size,
      qty: item.qty,
      unit_price: item.unitPrice,
      discount_type: item.discountType ?? "fixed",
      discount_value: item.discountValue ?? 0,
      allow_oversell: item.allowOversell ?? false,
    })),
  };
}

export async function createPosSale(input: CreatePosSaleInput): Promise<PosSale> {
  const sale = await apiRequest<ApiPosSale>("/pos-sales", {
    method: "POST",
    body: JSON.stringify(posSaleBody(input)),
  });
  return mapPosSale(sale);
}

export async function updatePosSale(
  saleId: string,
  input: CreatePosSaleInput,
): Promise<PosSale> {
  const sale = await apiRequest<ApiPosSale>(`/pos-sales/${saleId}`, {
    method: "PUT",
    body: JSON.stringify(posSaleBody(input)),
  });
  return mapPosSale(sale);
}

export async function updateCustomer(
  shopId: string,
  customerId: string,
  input: { name?: string; phone?: string },
): Promise<Customer> {
  const customer = await apiRequest<ApiCustomer>(
    `/customers/${customerId}?shop_id=${encodeURIComponent(shopId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return mapCustomer(customer);
}

/* ------------------------- Sales team & targets ------------------------- */

interface ApiTeamSalesSummary {
  employee_id: number;
  name: string;
  role: string;
  orders: number;
  revenue: number;
  target_amount: number;
  achieved_percent: number;
  period: string;
}

export interface TeamSalesSummary {
  employeeId: string;
  name: string;
  role: string;
  orders: number;
  revenue: number;
  targetAmount: number;
  achievedPercent: number;
  period: string;
}

export async function fetchTeamSalesSummary(
  shopId: string,
  period?: string,
): Promise<TeamSalesSummary[]> {
  const params = new URLSearchParams({ shop_id: shopId });
  if (period) params.set("period", period);
  const rows = await apiRequest<ApiTeamSalesSummary[]>(
    `/pos-sales/team-summary?${params.toString()}`,
  );
  return rows.map((row) => ({
    employeeId: String(row.employee_id),
    name: row.name,
    role: row.role,
    orders: row.orders,
    revenue: row.revenue,
    targetAmount: row.target_amount,
    achievedPercent: row.achieved_percent,
    period: row.period,
  }));
}

export async function setSalesTarget(input: {
  employeeId: string;
  period: string;
  targetAmount: number;
}): Promise<void> {
  await apiRequest("/pos-sales/targets", {
    method: "POST",
    body: JSON.stringify({
      employee_id: Number(input.employeeId),
      period: input.period,
      target_amount: input.targetAmount,
    }),
  });
}

/* ------------------------ Returns & POS settings ------------------------ */

export interface PosSetting {
  shopId: string;
  allowCashRefund: boolean;
}

export interface PosReturnInput {
  lines: { lineId: number; qty: number }[];
  resolution: "refund" | "credit_note" | "exchange";
  exchangeItems?: CreatePosSaleItem[];
  reason?: string;
  note?: string;
}

interface ApiPosReturnLine {
  id: number;
  sale_line_id: number | null;
  product_id: number | null;
  variant_id: number | null;
  product_name: string;
  size: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

interface ApiPosReturn {
  id: number;
  reference: string;
  shop_id: string;
  sale_id: number;
  customer_id: number | null;
  resolution: string;
  total: number;
  refund_amount: number;
  credit_amount: number;
  credit_note_reference: string | null;
  exchange_sale_id: number | null;
  exchange_reference: string | null;
  reason: string;
  note: string;
  created_at: string;
  lines: ApiPosReturnLine[];
}

export interface PosReturnRecord {
  id: string;
  reference: string;
  shopId: string;
  saleId: string;
  resolution: string;
  total: number;
  refundAmount: number;
  creditAmount: number;
  creditNoteReference?: string | null;
  exchangeReference?: string | null;
  reason: string;
  note: string;
  createdAt: string;
  lines: {
    productName: string;
    size: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }[];
}

function mapPosReturn(record: ApiPosReturn): PosReturnRecord {
  return {
    id: String(record.id),
    reference: record.reference,
    shopId: record.shop_id,
    saleId: String(record.sale_id),
    resolution: record.resolution,
    total: record.total,
    refundAmount: record.refund_amount,
    creditAmount: record.credit_amount,
    creditNoteReference: record.credit_note_reference,
    exchangeReference: record.exchange_reference,
    reason: record.reason,
    note: record.note,
    createdAt: record.created_at,
    lines: (record.lines ?? []).map((line) => ({
      productName: line.product_name,
      size: line.size,
      qty: line.qty,
      unitPrice: line.unit_price,
      lineTotal: line.line_total,
    })),
  };
}

export async function fetchPosSettings(shopId: string): Promise<PosSetting> {
  const setting = await apiRequest<{ shop_id: string; allow_cash_refund: boolean }>(
    `/pos-settings?shop_id=${encodeURIComponent(shopId)}`,
  );
  return { shopId: setting.shop_id, allowCashRefund: setting.allow_cash_refund };
}

export async function updatePosSettings(
  shopId: string,
  allowCashRefund: boolean,
): Promise<PosSetting> {
  const setting = await apiRequest<{ shop_id: string; allow_cash_refund: boolean }>(
    `/pos-settings?shop_id=${encodeURIComponent(shopId)}`,
    {
      method: "PUT",
      body: JSON.stringify({ allow_cash_refund: allowCashRefund }),
    },
  );
  return { shopId: setting.shop_id, allowCashRefund: setting.allow_cash_refund };
}

export async function createPosReturn(
  saleId: string,
  input: PosReturnInput,
): Promise<PosReturnRecord> {
  const record = await apiRequest<ApiPosReturn>(`/pos-returns/${saleId}`, {
    method: "POST",
    body: JSON.stringify({
      lines: input.lines.map((line) => ({ line_id: line.lineId, qty: line.qty })),
      resolution: input.resolution,
      exchange_items: (input.exchangeItems ?? []).map((item) => ({
        product_id: item.productId ? Number(item.productId) : undefined,
        product_name: item.productName,
        size: item.size,
        qty: item.qty,
        unit_price: item.unitPrice,
        discount_type: item.discountType ?? "fixed",
        discount_value: item.discountValue ?? 0,
        allow_oversell: item.allowOversell ?? false,
      })),
      reason: input.reason ?? "",
      note: input.note ?? "",
    }),
  });
  return mapPosReturn(record);
}

export async function fetchPosReturns(shopId: string): Promise<PosReturnRecord[]> {
  const rows = await apiRequest<ApiPosReturn[]>(
    `/pos-returns?shop_id=${encodeURIComponent(shopId)}`,
  );
  return rows.map(mapPosReturn);
}

/* ---------------------- Seller onboarding (Phase B) ---------------------- */

interface ApiSellerProfile {
  shop_id: string;
  business_name: string;
  business_type: string;
  contact_email: string;
  contact_phone: string;
  legal_entity_id: string | null;
  description: string;
  status: string;
  payout_status: string;
}

interface ApiLocation {
  id: number;
  name: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  timezone: string;
  fulfillment_options: string[];
  allow_negative_stock: boolean;
  adjustment_approval_threshold: number;
  is_active: boolean;
}

interface ApiPayout {
  method: string;
  account_name: string;
  account_number_masked: string;
  ifsc: string;
  upi_id: string;
  gstin: string;
  verification_status: string;
}

interface ApiOnboardingTask {
  key: string;
  label: string;
  status: string;
  blocked_reason: string | null;
  sort_order: number;
}

interface ApiOnboarding {
  tasks: ApiOnboardingTask[];
  completed: number;
  total: number;
  percent: number;
}

interface ApiSellerMe {
  profile: ApiSellerProfile | null;
  locations: ApiLocation[];
  payout: ApiPayout | null;
  onboarding: ApiOnboarding;
}

function mapSellerProfile(p: ApiSellerProfile): SellerProfile {
  return SellerProfileSchema.parse({
    shopId: p.shop_id,
    businessName: p.business_name,
    businessType: p.business_type,
    contactEmail: p.contact_email,
    contactPhone: p.contact_phone,
    legalEntityId: p.legal_entity_id,
    description: p.description,
    status: p.status,
    payoutStatus: p.payout_status,
  });
}

function mapLocation(l: ApiLocation): SellerLocation {
  return SellerLocationSchema.parse({
    id: String(l.id),
    name: l.name,
    addressLine1: l.address_line1,
    addressLine2: l.address_line2,
    city: l.city,
    state: l.state,
    postalCode: l.postal_code,
    country: l.country,
    timezone: l.timezone,
    fulfillmentOptions: l.fulfillment_options,
    allowNegativeStock: l.allow_negative_stock,
    adjustmentApprovalThreshold: l.adjustment_approval_threshold,
    isActive: l.is_active,
  });
}

function mapPayout(p: ApiPayout): PayoutInfo {
  return PayoutInfoSchema.parse({
    method: p.method,
    accountName: p.account_name,
    accountNumberMasked: p.account_number_masked,
    ifsc: p.ifsc,
    upiId: p.upi_id,
    gstin: p.gstin,
    verificationStatus: p.verification_status,
  });
}

export async function fetchSellerMe(): Promise<SellerMe> {
  const me = await apiRequest<ApiSellerMe>("/sellers/me");
  return SellerMeSchema.parse({
    profile: me.profile ? mapSellerProfile(me.profile) : null,
    locations: me.locations.map(mapLocation),
    payout: me.payout ? mapPayout(me.payout) : null,
    onboarding: {
      tasks: me.onboarding.tasks.map((t) => ({
        key: t.key,
        label: t.label,
        status: t.status,
        blockedReason: t.blocked_reason,
        sortOrder: t.sort_order,
      })),
      completed: me.onboarding.completed,
      total: me.onboarding.total,
      percent: me.onboarding.percent,
    },
  });
}

export interface SellerProfileInput {
  businessName: string;
  businessType: BusinessType;
  contactEmail: string;
  contactPhone: string;
  legalEntityId?: string | null;
  description: string;
}

export async function updateSellerProfile(
  input: SellerProfileInput,
): Promise<SellerProfile> {
  const profile = await apiRequest<ApiSellerProfile>("/sellers/me", {
    method: "PUT",
    body: JSON.stringify({
      business_name: input.businessName,
      business_type: input.businessType,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      legal_entity_id: input.legalEntityId || null,
      description: input.description,
    }),
  });
  return mapSellerProfile(profile);
}

export interface SellerLocationInput {
  name: string;
  city: string;
  postalCode: string;
  state?: string;
  addressLine1?: string;
  timezone?: string;
  fulfillmentOptions?: FulfillmentOption[];
}

export async function createSellerLocation(
  input: SellerLocationInput,
): Promise<SellerLocation> {
  const location = await apiRequest<ApiLocation>("/sellers/me/locations", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      city: input.city,
      postal_code: input.postalCode,
      state: input.state ?? "",
      address_line1: input.addressLine1 ?? "",
      timezone: input.timezone ?? "Asia/Kolkata",
      fulfillment_options: input.fulfillmentOptions ?? ["pickup", "ship_from_store"],
    }),
  });
  return mapLocation(location);
}

export async function updateSellerLocation(
  locationId: string,
  input: Partial<SellerLocationInput> & { isActive?: boolean },
): Promise<SellerLocation> {
  const location = await apiRequest<ApiLocation>(
    `/sellers/me/locations/${locationId}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        name: input.name,
        city: input.city,
        postal_code: input.postalCode,
        state: input.state,
        address_line1: input.addressLine1,
        timezone: input.timezone,
        fulfillment_options: input.fulfillmentOptions,
        is_active: input.isActive,
      }),
    },
  );
  return mapLocation(location);
}

export interface PayoutInput {
  method: "bank" | "upi";
  accountName: string;
  accountNumber: string;
  ifsc: string;
  upiId: string;
  gstin: string;
}

export async function updatePayout(input: PayoutInput): Promise<PayoutInfo> {
  const payout = await apiRequest<ApiPayout>("/sellers/me/payout", {
    method: "PUT",
    body: JSON.stringify({
      method: input.method,
      account_name: input.accountName,
      account_number: input.accountNumber,
      ifsc: input.ifsc,
      upi_id: input.upiId,
      gstin: input.gstin,
    }),
  });
  return mapPayout(payout);
}

/* ---------------------------- Inventory (Phase D) ---------------------------- */

interface ApiStockRow {
  variant_id: number;
  product_id: number;
  product_name: string;
  size: string;
  sku: string | null;
  location_id: number;
  on_hand: number;
  reserved: number;
  available: number;
  damaged: number;
  in_transit: number;
  low_stock: boolean;
}

interface ApiLedgerEntry {
  id: number;
  variant_id: number;
  location_id: number;
  event_type: string;
  qty_delta: number;
  reserved_delta: number;
  on_hand_after: number;
  reserved_after: number;
  available_after: number;
  reason: string;
  created_at: string;
}

interface ApiLowStock {
  variant_id: number;
  location_id: number;
  available: number;
  threshold: number;
  product_name: string;
  size: string;
}

export async function fetchInventoryStock(locationId: number): Promise<StockRow[]> {
  const rows = await apiRequest<ApiStockRow[]>(
    `/inventory/stock?location_id=${locationId}`,
  );
  return rows.map((r) =>
    StockRowSchema.parse({
      variantId: r.variant_id,
      productId: r.product_id,
      productName: r.product_name,
      size: r.size,
      sku: r.sku,
      locationId: r.location_id,
      onHand: r.on_hand,
      reserved: r.reserved,
      available: r.available,
      damaged: r.damaged,
      inTransit: r.in_transit,
      lowStock: r.low_stock,
    }),
  );
}

export async function fetchInventoryLedger(
  locationId: number,
  variantId?: number,
  limit = 100,
): Promise<LedgerEntry[]> {
  const params = new URLSearchParams({
    location_id: String(locationId),
    limit: String(limit),
  });
  if (variantId !== undefined) params.set("variant_id", String(variantId));
  const rows = await apiRequest<ApiLedgerEntry[]>(
    `/inventory/ledger?${params.toString()}`,
  );
  return rows.map((r) =>
    LedgerEntrySchema.parse({
      id: r.id,
      variantId: r.variant_id,
      locationId: r.location_id,
      eventType: r.event_type,
      qtyDelta: r.qty_delta,
      reservedDelta: r.reserved_delta,
      onHandAfter: r.on_hand_after,
      reservedAfter: r.reserved_after,
      availableAfter: r.available_after,
      reason: r.reason,
      createdAt: r.created_at,
    }),
  );
}

export async function fetchLowStock(locationId: number): Promise<LowStock[]> {
  const rows = await apiRequest<ApiLowStock[]>(
    `/inventory/low-stock?location_id=${locationId}`,
  );
  return rows.map((r) =>
    LowStockSchema.parse({
      variantId: r.variant_id,
      locationId: r.location_id,
      available: r.available,
      threshold: r.threshold,
      productName: r.product_name,
      size: r.size,
    }),
  );
}

export interface ReceiveStockInput {
  variantId: number;
  locationId: number;
  qty: number;
  reason?: string;
}

export async function receiveStock(input: ReceiveStockInput): Promise<void> {
  await apiRequest("/inventory/receive", {
    method: "POST",
    body: JSON.stringify({
      variant_id: input.variantId,
      location_id: input.locationId,
      qty: input.qty,
      reason: input.reason ?? "",
    }),
  });
}

export interface AdjustStockInput {
  variantId: number;
  locationId: number;
  newOnHand: number;
  reason: string;
}

export async function adjustStock(input: AdjustStockInput): Promise<void> {
  await apiRequest("/inventory/adjust", {
    method: "POST",
    body: JSON.stringify({
      variant_id: input.variantId,
      location_id: input.locationId,
      new_on_hand: input.newOnHand,
      reason: input.reason,
    }),
  });
}

export async function backfillInventory(locationId: number): Promise<number> {
  const result = await apiRequest<{ created: number }>("/inventory/backfill", {
    method: "POST",
    body: JSON.stringify({ location_id: locationId }),
  });
  return result.created;
}

export interface RegisterSellerInput {
  businessName: string;
  businessType: BusinessType;
  ownerName: string;
  contactEmail: string;
  contactPhone?: string;
  password: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export async function registerSeller(input: RegisterSellerInput): Promise<Session> {
  const response = await apiRequest<{ token: string; employee: ApiEmployee }>(
    "/sellers/register",
    {
      method: "POST",
      body: JSON.stringify({
        business_name: input.businessName,
        business_type: input.businessType,
        owner_name: input.ownerName,
        contact_email: input.contactEmail,
        contact_phone: input.contactPhone ?? "",
        password: input.password,
        city: input.city ?? "",
        state: input.state ?? "",
        postal_code: input.postalCode ?? "",
      }),
    },
  );
  return SessionSchema.parse({
    token: response.token,
    employee: mapEmployee(response.employee),
  });
}
