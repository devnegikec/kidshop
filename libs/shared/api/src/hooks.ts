import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import type {
  AssistedOrder,
  CreateAssistedOrderInput,
  CreateEmployeeInput,
  Customer,
  Employee,
  EmployeeStatus,
  LoginInput,
  ManagedProduct,
  PayoutInfo,
  PosSale,
  SellerLocation,
  SellerMe,
  SellerProfile,
  Session,
} from "@shopkid/schemas";
import {
  createAssistedOrder,
  createCustomer,
  createEmployee,
  createPosSale,
  createSellerLocation,
  fetchAssistedOrders,
  fetchCrossStoreAvailability,
  fetchCustomerSummary,
  fetchCustomers,
  fetchManagedProducts,
  fetchPosReturns,
  fetchPosSales,
  fetchPosSettings,
  createPosReturn,
  updatePosSettings,
  fetchTeamSalesSummary,
  setSalesTarget,
  fetchInventoryLedger,
  importProductsFile,
  updateManagedProduct,
  fetchInventoryStock,
  fetchLowStock,
  fetchProductSummary,
  fetchProducts,
  fetchSellerMe,
  fetchShops,
  fetchStaff,
  login,
  updateEmployeeStatus,
  updatePosSale,
  updateCustomer,
  updatePayout,
  updateSellerLocation,
  updateSellerProfile,
  receiveStock,
  adjustStock,
  backfillInventory,
  registerSeller,
  type CreatePosSaleInput,
  type ImportReport,
  type PosReturnInput,
  type PosReturnRecord,
  type PosSetting,
  type UpdateManagedProductInput,
  type PayoutInput,
  type SellerLocationInput,
  type SellerProfileInput,
  type ReceiveStockInput,
  type AdjustStockInput,
  type RegisterSellerInput,
} from "./client";

export const queryKeys = {
  shops: ["shops"] as const,
  products: (shopId: string, q = "", page = 1, pageSize = 30) =>
    ["products", shopId, q, page, pageSize] as const,
  managedProducts: (shopId: string, q = "", page = 1, pageSize = 25) =>
    ["managed-products", shopId, q, page, pageSize] as const,
  customers: (shopId: string, q = "", page = 1, pageSize = 50) =>
    ["customers", shopId, q, page, pageSize] as const,
  customerSummary: (shopId: string) => ["customers-summary", shopId] as const,
  productSummary: (shopId: string) => ["products-summary", shopId] as const,
  crossStore: (query: string, shopId: string) => ["cross-store", shopId, query] as const,
  assistedOrders: (shopId: string) => ["assisted-orders", shopId] as const,
  staff: (shopId: string) => ["staff", shopId] as const,
  sellerMe: ["seller-me"] as const,
  inventoryStock: (locationId: number | null) =>
    ["inventory-stock", locationId] as const,
  inventoryLedger: (locationId: number | null, variantId?: number) =>
    ["inventory-ledger", locationId, variantId ?? null] as const,
  lowStock: (locationId: number | null) => ["low-stock", locationId] as const,
  posSales: (
    shopId: string,
    from = "",
    to = "",
    page = 1,
    pageSize = 25,
    status = "completed",
  ) => ["pos-sales", shopId, from, to, page, pageSize, status] as const,
  teamSummary: (shopId: string, period: string) =>
    ["team-summary", shopId, period] as const,
  posSettings: (shopId: string) => ["pos-settings", shopId] as const,
  posReturns: (shopId: string) => ["pos-returns", shopId] as const,
};

export function useShops() {
  return useQuery({ queryKey: queryKeys.shops, queryFn: fetchShops, staleTime: Infinity });
}

export function useProducts(
  shopId: string,
  q = "",
  page = 1,
  pageSize = 30,
) {
  return useQuery({
    queryKey: queryKeys.products(shopId, q, page, pageSize),
    queryFn: () => fetchProducts(shopId, q, page, pageSize),
    enabled: Boolean(shopId),
  });
}

export function useManagedProducts(
  shopId: string,
  q = "",
  page = 1,
  pageSize = 25,
) {
  return useQuery({
    queryKey: queryKeys.managedProducts(shopId, q, page, pageSize),
    queryFn: () => fetchManagedProducts(shopId, q, page, pageSize),
    enabled: Boolean(shopId),
  });
}

export function useUpdateManagedProduct(): UseMutationResult<
  ManagedProduct,
  Error,
  { productId: number; input: UpdateManagedProductInput }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, input }) => updateManagedProduct(productId, input),
    onSuccess: (product) => {
      queryClient.invalidateQueries({ queryKey: ["managed-products", product.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products", product.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products-summary", product.shopId] });
    },
  });
}

export function useImportProducts(): UseMutationResult<
  ImportReport,
  Error,
  { shopId: string; file: File; dryRun?: boolean }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shopId, file, dryRun }) =>
      importProductsFile(shopId, file, dryRun),
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ["managed-products", report.shop_id] });
      queryClient.invalidateQueries({ queryKey: ["products", report.shop_id] });
      queryClient.invalidateQueries({ queryKey: ["products-summary", report.shop_id] });
    },
  });
}

export function useCustomers(
  shopId: string,
  q = "",
  page = 1,
  pageSize = 50,
) {
  return useQuery({
    queryKey: queryKeys.customers(shopId, q, page, pageSize),
    queryFn: () => fetchCustomers(shopId, q, page, pageSize),
    enabled: Boolean(shopId),
  });
}

export function useCustomerSummary(shopId: string) {
  return useQuery({
    queryKey: queryKeys.customerSummary(shopId),
    queryFn: () => fetchCustomerSummary(shopId),
    enabled: Boolean(shopId),
  });
}

export function useProductSummary(shopId: string) {
  return useQuery({
    queryKey: queryKeys.productSummary(shopId),
    queryFn: () => fetchProductSummary(shopId),
    enabled: Boolean(shopId),
  });
}

export function useCrossStore(query: string, shopId: string) {
  return useQuery({
    queryKey: queryKeys.crossStore(query, shopId),
    queryFn: () => fetchCrossStoreAvailability(query, shopId),
    enabled: Boolean(shopId),
    staleTime: 10_000,
  });
}

export function useAssistedOrders(shopId: string) {
  return useQuery({
    queryKey: queryKeys.assistedOrders(shopId),
    queryFn: () => fetchAssistedOrders(shopId),
    enabled: Boolean(shopId),
  });
}

export function useCreateAssistedOrder(): UseMutationResult<
  AssistedOrder,
  Error,
  CreateAssistedOrderInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAssistedOrder,
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assistedOrders(order.referringShopId) });
      queryClient.invalidateQueries({ queryKey: ["cross-store"] });
      queryClient.invalidateQueries({ queryKey: ["products", order.owningShopId] });
      queryClient.invalidateQueries({ queryKey: ["products", order.referringShopId] });
      queryClient.invalidateQueries({ queryKey: ["products-summary"] });
    },
  });
}

/* ------------------------- Auth & staff hooks ------------------------- */

export function useLogin(): UseMutationResult<Session, Error, LoginInput> {
  return useMutation({ mutationFn: login });
}

export function useStaff(shopId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.staff(shopId),
    queryFn: () => fetchStaff(shopId),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useCreateEmployee(): UseMutationResult<
  Employee,
  Error,
  { shopId: string; input: CreateEmployeeInput }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shopId, input }) => createEmployee(shopId, input),
    onSuccess: (employee) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.staff(employee.shopId) });
    },
  });
}

export function useUpdateEmployeeStatus(): UseMutationResult<
  Employee,
  Error,
  { shopId: string; employeeId: string; status: EmployeeStatus }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shopId, employeeId, status }) =>
      updateEmployeeStatus(shopId, employeeId, status),
    onSuccess: (employee) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.staff(employee.shopId) });
    },
  });
}

/* ----------------------------- POS sales ----------------------------- */

export function usePosSales(
  shopId: string,
  from: string,
  to: string,
  page = 1,
  pageSize = 25,
  status: "draft" | "completed" = "completed",
) {
  return useQuery({
    queryKey: queryKeys.posSales(shopId, from, to, page, pageSize, status),
    queryFn: () => fetchPosSales(shopId, from, to, page, pageSize, status),
    enabled: Boolean(shopId),
  });
}

export function usePosSettings(shopId: string) {
  return useQuery({
    queryKey: queryKeys.posSettings(shopId),
    queryFn: () => fetchPosSettings(shopId),
    enabled: Boolean(shopId),
  });
}

export function useUpdatePosSettings(): UseMutationResult<
  PosSetting,
  Error,
  { shopId: string; allowCashRefund: boolean }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shopId, allowCashRefund }) =>
      updatePosSettings(shopId, allowCashRefund),
    onSuccess: (setting) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.posSettings(setting.shopId) }),
  });
}

export function usePosReturns(shopId: string) {
  return useQuery({
    queryKey: queryKeys.posReturns(shopId),
    queryFn: () => fetchPosReturns(shopId),
    enabled: Boolean(shopId),
  });
}

export function useCreatePosReturn(): UseMutationResult<
  PosReturnRecord,
  Error,
  { saleId: string; shopId: string; input: PosReturnInput }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, input }) => createPosReturn(saleId, input),
    onSuccess: (_record, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.posReturns(variables.shopId) });
      queryClient.invalidateQueries({ queryKey: ["pos-sales", variables.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products", variables.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products-summary", variables.shopId] });
      queryClient.invalidateQueries({ queryKey: ["managed-products", variables.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers", variables.shopId] });
    },
  });
}

export function useTeamSalesSummary(shopId: string, period: string) {
  return useQuery({
    queryKey: queryKeys.teamSummary(shopId, period),
    queryFn: () => fetchTeamSalesSummary(shopId, period),
    enabled: Boolean(shopId && period),
  });
}

export function useSetSalesTarget(): UseMutationResult<
  void,
  Error,
  { employeeId: string; period: string; targetAmount: number; shopId: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, period, targetAmount }) =>
      setSalesTarget({ employeeId, period, targetAmount }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.teamSummary(variables.shopId, variables.period),
      });
    },
  });
}

export function useCreatePosSale(): UseMutationResult<PosSale, Error, CreatePosSaleInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPosSale,
    onSuccess: (sale) => {
      queryClient.invalidateQueries({ queryKey: ["pos-sales", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products-summary", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers-summary", sale.shopId] });
    },
  });
}

export function useCreateCustomer(): UseMutationResult<
  Customer,
  Error,
  { shopId: string; name: string; phone?: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shopId, ...input }) => createCustomer(shopId, input),
    onSuccess: (customer) => {
      queryClient.invalidateQueries({ queryKey: ["customers", customer.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers-summary", customer.shopId] });
    },
  });
}

export function useUpdateCustomer(): UseMutationResult<
  Customer,
  Error,
  { shopId: string; customerId: string; name?: string; phone?: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shopId, customerId, ...input }) =>
      updateCustomer(shopId, customerId, input),
    onSuccess: (customer) => {
      queryClient.invalidateQueries({ queryKey: ["customers", customer.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers-summary", customer.shopId] });
    },
  });
}

export function useUpdatePosSale(): UseMutationResult<
  PosSale,
  Error,
  { saleId: string } & CreatePosSaleInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, ...input }) => updatePosSale(saleId, input),
    onSuccess: (sale) => {
      queryClient.invalidateQueries({ queryKey: ["pos-sales", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["products-summary", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers", sale.shopId] });
      queryClient.invalidateQueries({ queryKey: ["customers-summary", sale.shopId] });
    },
  });
}

/* ---------------------- Seller onboarding (Phase B) ---------------------- */

export function useSellerMe() {
  return useQuery({
    queryKey: queryKeys.sellerMe,
    queryFn: fetchSellerMe,
    staleTime: 10_000,
  });
}

export function useUpdateSellerProfile(): UseMutationResult<
  SellerProfile,
  Error,
  SellerProfileInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSellerProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sellerMe }),
  });
}

export function useCreateSellerLocation(): UseMutationResult<
  SellerLocation,
  Error,
  SellerLocationInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSellerLocation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sellerMe }),
  });
}

export function useUpdateSellerLocation(): UseMutationResult<
  SellerLocation,
  Error,
  { id: string; input: Partial<SellerLocationInput> & { isActive?: boolean } }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }) => updateSellerLocation(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sellerMe }),
  });
}

export function useUpdatePayout(): UseMutationResult<PayoutInfo, Error, PayoutInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePayout,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sellerMe }),
  });
}

/* ---------------------------- Inventory (Phase D) ---------------------------- */

function invalidateInventory(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["inventory-stock"] });
  queryClient.invalidateQueries({ queryKey: ["inventory-ledger"] });
  queryClient.invalidateQueries({ queryKey: ["low-stock"] });
  queryClient.invalidateQueries({ queryKey: ["products"] });
  queryClient.invalidateQueries({ queryKey: ["products-summary"] });
}

export function useInventoryStock(locationId: number | null) {
  return useQuery({
    queryKey: queryKeys.inventoryStock(locationId),
    queryFn: () => fetchInventoryStock(locationId as number),
    enabled: locationId != null,
  });
}

export function useInventoryLedger(locationId: number | null, variantId?: number) {
  return useQuery({
    queryKey: queryKeys.inventoryLedger(locationId, variantId),
    queryFn: () => fetchInventoryLedger(locationId as number, variantId),
    enabled: locationId != null,
  });
}

export function useLowStock(locationId: number | null) {
  return useQuery({
    queryKey: queryKeys.lowStock(locationId),
    queryFn: () => fetchLowStock(locationId as number),
    enabled: locationId != null,
  });
}

export function useReceiveStock(): UseMutationResult<void, Error, ReceiveStockInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: receiveStock,
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useAdjustStock(): UseMutationResult<void, Error, AdjustStockInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adjustStock,
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useBackfillInventory(): UseMutationResult<number, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: backfillInventory,
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useRegisterSeller(): UseMutationResult<
  Session,
  Error,
  RegisterSellerInput
> {
  return useMutation({ mutationFn: registerSeller });
}
