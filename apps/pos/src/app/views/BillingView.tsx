import { useDeferredValue, useEffect, useState } from "react";
import {
  fetchProductByBarcode,
  useCreateCustomer,
  useCreatePosSale,
  useCustomers,
  useProducts,
  useShops,
  useStaff,
} from "@shopkid/api";
import type { PosSale, Product } from "@shopkid/schemas";
import {
  cartTotals,
  formatINR,
  formatINRExact,
  lineNetTotal,
  useAuthStore,
  useCartStore,
} from "@shopkid/state";
import { buildInvoiceText, emailUrl, smsUrl, whatsappUrl } from "../lib/invoice";

function ProductCard({ product }: { product: Product }) {
  const [size, setSize] = useState(product.sizes[0]);
  const addItem = useCartStore((s) => s.addItem);
  const stockFor = (value: string) =>
    product.variants.find((v) => v.size === value)?.stock ?? product.stock;
  const available = stockFor(size);
  const totalOut = product.stock <= 0;

  return (
    <article className={`product-card ${totalOut ? "out" : ""}`}>
      <div className="product-emoji">{product.emoji}</div>
      <div className="product-body">
        <p className="product-name">{product.name}</p>
        <p className="product-meta">
          {formatINR(product.price)} ·{" "}
          <span className={available <= 0 ? "stock-out" : "stock-ok"}>
            {available <= 0 ? `Out of stock (${size})` : `${available} in ${size}`}
          </span>
        </p>
        <div className="product-actions">
          <select value={size} onChange={(e) => setSize(e.target.value)}>
            {product.sizes.map((s) => (
              <option key={s} value={s}>
                {s} ({stockFor(s)})
              </option>
            ))}
          </select>
          <button className="btn tiny" onClick={() => addItem(product, size)}>
            Add{available <= 0 ? " (out of stock)" : ""}
          </button>
        </div>
      </div>
    </article>
  );
}

export function BillingView({ shopId }: { shopId: string }) {
  const PAGE_SIZE = 24;
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [deferredSearch]);

  const { data: productPage, isLoading } = useProducts(
    shopId,
    deferredSearch,
    page,
    PAGE_SIZE,
  );
  const products = productPage?.items ?? [];
  const totalProducts = productPage?.total ?? 0;

  const [customerQuery, setCustomerQuery] = useState("");
  const deferredCustomerQuery = useDeferredValue(customerQuery);
  const { data: customerPage } = useCustomers(shopId, deferredCustomerQuery, 1, 8);
  const customers = customerPage?.items ?? [];

  const lines = useCartStore((s) => s.lines);
  const customerId = useCartStore((s) => s.customerId);
  const customerName = useCartStore((s) => s.customerName);
  const discount = useCartStore((s) => s.discount);
  const discountType = useCartStore((s) => s.discountType);
  const addItem = useCartStore((s) => s.addItem);
  const addCustomItem = useCartStore((s) => s.addCustomItem);
  const setCustomer = useCartStore((s) => s.setCustomer);
  const setDiscount = useCartStore((s) => s.setDiscount);
  const setDiscountType = useCartStore((s) => s.setDiscountType);
  const setLineDiscount = useCartStore((s) => s.setLineDiscount);
  const setQty = useCartStore((s) => s.setQty);
  const removeLine = useCartStore((s) => s.removeLine);
  const clear = useCartStore((s) => s.clear);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [payMethod, setPayMethod] = useState("Cash");
  const [splitPayments, setSplitPayments] = useState<Record<string, string>>({
    Cash: "",
    UPI: "",
    Card: "",
  });
  const [lastSale, setLastSale] = useState<PosSale | null>(null);
  const [scanStatus, setScanStatus] = useState("");
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [customerError, setCustomerError] = useState("");
  const [showCustomItem, setShowCustomItem] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customError, setCustomError] = useState("");
  const todayIso = new Date().toISOString().slice(0, 10);
  const [saleDate, setSaleDate] = useState(todayIso);
  const [note, setNote] = useState("");
  const createSale = useCreatePosSale();
  const createCustomerMutation = useCreateCustomer();
  const { data: shops } = useShops();
  const shopName = shops?.find((shop) => shop.id === shopId)?.name ?? "ShopKid";
  const sessionEmployee = useAuthStore((s) => s.session?.employee);
  const { data: staff } = useStaff(shopId, true);
  const [salesEmployeeId, setSalesEmployeeId] = useState(
    sessionEmployee?.id ?? "",
  );

  useEffect(() => {
    if (!salesEmployeeId && sessionEmployee) {
      setSalesEmployeeId(sessionEmployee.id);
    }
  }, [salesEmployeeId, sessionEmployee]);

  const totals = cartTotals(lines, discount, discountType);
  const isSplit = payMethod === "Split";
  const splitTotal = Object.values(splitPayments).reduce(
    (sum, value) => sum + (Number(value) || 0),
    0,
  );
  const splitRemaining = Math.round((totals.total - splitTotal) * 100) / 100;
  const invoice = lastSale ? buildInvoiceText(lastSale, shopName) : "";

  const handleScan = async (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    const code = search.trim();
    if (!/^[\w-]{6,}$/.test(code)) return;
    event.preventDefault();
    try {
      const product = await fetchProductByBarcode(shopId, code);
      const variant =
        product.variants.find((v) => v.barcode === code) ??
        product.variants.find((v) => v.stock > 0) ??
        product.variants[0];
      if (!variant) {
        setScanStatus("No variant found for this barcode");
        return;
      }
      addItem(product, variant.size);
      setScanStatus(
        variant.stock <= 0
          ? `Added ${product.name} · ${variant.size} (out of stock)`
          : `Added ${product.name} · ${variant.size}`,
      );
      setSearch("");
      setPage(1);
    } catch (error) {
      setScanStatus(error instanceof Error ? error.message : "Barcode not found");
      // Not in the catalogue — offer to add it as a free-text line.
      setCustomName(search.trim());
      setShowCustomItem(true);
    }
  };

  const addCustomLine = () => {
    const price = Number(customPrice);
    if (!customName.trim()) {
      setCustomError("Enter an item name");
      return;
    }
    if (!customPrice.trim() || Number.isNaN(price) || price < 0) {
      setCustomError("Enter a valid price");
      return;
    }
    addCustomItem(customName, price);
    setCustomName("");
    setCustomPrice("");
    setCustomError("");
    setShowCustomItem(false);
  };

  const createNewCustomer = () => {
    const phone = deferredCustomerQuery.trim();
    setCustomerError("");
    createCustomerMutation.mutate(
      { shopId, name: newCustomerName.trim() || phone, phone },
      {
        onSuccess: (customer) => {
          setCustomer(customer.id, customer.name);
          setCustomerQuery("");
          setAddingCustomer(false);
          setNewCustomerName("");
        },
        onError: (error) => setCustomerError(error.message),
      },
    );
  };

  const submitSale = (status: "completed" | "draft") => {
    if (!lines.length) return;
    setMessage(null);
    const isDraft = status === "draft";

    if (!isDraft && isSplit && Math.abs(splitRemaining) > 0.01) {
      setMessage({
        kind: "error",
        text:
          splitRemaining > 0
            ? `Split payments are short by ${formatINRExact(splitRemaining)}`
            : `Split payments exceed the total by ${formatINRExact(-splitRemaining)}`,
      });
      return;
    }

    const payments = isDraft
      ? []
      : isSplit
        ? Object.entries(splitPayments)
            .map(([method, value]) => ({ method, amount: Number(value) || 0 }))
            .filter((payment) => payment.amount > 0)
        : [{ method: payMethod, amount: totals.total }];

    const itemsPayload = lines.map((line) => ({
      productId: line.custom ? undefined : line.productId,
      productName: line.custom ? line.name : undefined,
      size: line.size,
      qty: line.qty,
      unitPrice: line.price,
      discountType: line.discountType,
      discountValue: line.discountValue,
      allowOversell: !line.custom && line.qty > line.stock,
    }));
    const snapshot = {
      customerId,
      discount,
      discountType,
      note,
      saleDate,
      items: lines.map((line) => ({
        productId: line.productId,
        size: line.size,
        qty: line.qty,
        discountType: line.discountType,
        discountValue: line.discountValue,
      })),
    };
    createSale.mutate(
      {
        customerId: customerId ?? undefined,
        salesEmployeeId: salesEmployeeId || undefined,
        status,
        paymentMethod: isSplit ? "Split" : payMethod,
        discountType,
        discountValue: discount,
        taxPercent: 5,
        saleDate,
        note,
        payments,
        items: itemsPayload,
      },
      {
        onSuccess: (sale) => {
          setLastSale(sale);
          setSplitPayments({ Cash: "", UPI: "", Card: "" });
          setMessage({
            kind: "success",
            text: isDraft
              ? `Draft ${sale.reference} saved · ${formatINRExact(sale.total)}`
              : `Sale ${sale.reference} saved · ${formatINRExact(sale.total)}`,
          });
          // Only clear if the cashier has not started/edited another cart.
          const state = useCartStore.getState();
          const unchanged =
            state.customerId === snapshot.customerId &&
            state.discount === snapshot.discount &&
            state.discountType === snapshot.discountType &&
            state.lines.length === snapshot.items.length &&
            state.lines.every((line, index) => {
              const original = snapshot.items[index];
              return (
                line.productId === original.productId &&
                line.size === original.size &&
                line.qty === original.qty &&
                line.discountType === original.discountType &&
                line.discountValue === original.discountValue
              );
            });
          if (unchanged) {
            clear();
            setNote("");
            setSaleDate(todayIso);
          }
        },
        onError: (error) => setMessage({ kind: "error", text: error.message }),
      },
    );
  };

  const completeSale = () => submitSale("completed");
  const saveDraft = () => submitSale("draft");

  return (
    <div className="billing-grid">
      <section className="panel catalog-panel">
        <div className="panel-head">
          <h2>Products · {shopId.toUpperCase()}</h2>
          <div className="panel-head-actions">
            <input
              className="search catalog-search"
              placeholder="Search or scan barcode…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleScan}
            />
            <button
              className="btn tiny"
              type="button"
              onClick={() => {
                setShowCustomItem((open) => !open);
                setCustomError("");
              }}
            >
              + Custom item
            </button>
          </div>
        </div>
        {showCustomItem && (
          <div className="custom-item-form">
            <input
              placeholder="Item name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            <input
              type="number"
              min={0}
              placeholder="Price ₹"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
            />
            <button className="btn tiny primary" type="button" onClick={addCustomLine}>
              Add
            </button>
            <button
              className="btn tiny"
              type="button"
              onClick={() => {
                setShowCustomItem(false);
                setCustomError("");
              }}
            >
              Cancel
            </button>
          </div>
        )}
        {customError && <p className="notice error">{customError}</p>}
        {scanStatus && (
          <p className={`notice ${scanStatus.startsWith("Added") ? "success" : "error"}`}>
            {scanStatus}
          </p>
        )}
        <div className="catalog-scroll">
          {isLoading && <p className="muted pad">Loading catalogue…</p>}
          <div className="catalog-grid">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {!isLoading && !products.length && (
            <p className="muted pad">No products match “{search}”.</p>
          )}
        </div>
        <div className="pager">
          <span className="muted tiny">
            {totalProducts ? `${productPage!.offset + 1}–${Math.min(productPage!.offset + PAGE_SIZE, totalProducts)} of ${totalProducts}` : "0"} products
          </span>
          <div className="pager-buttons">
            <button className="btn tiny" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </button>
            <span className="muted tiny">Page {page}</span>
            <button
              className="btn tiny"
              disabled={page * PAGE_SIZE >= totalProducts}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <section className="panel cart-panel">
        <div className="panel-head">
          <h2>Current bill</h2>
          <button className="link" onClick={clear}>
            Clear
          </button>
        </div>

        <div className="cart-customer">
          <p className="field-label">Customer</p>
          {customerId ? (
            <div className="attached-customer">
              <span className="strong">👤 {customerName ?? `#${customerId}`}</span>
              <button className="link" onClick={() => setCustomer(null, null)}>
                Change
              </button>
            </div>
          ) : (
            <>
              <input
                className="customer-search"
                placeholder="Search name or phone…"
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
              />
              {deferredCustomerQuery.trim().length >= 2 && (
                <div className="customer-results">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCustomer(c.id, c.name);
                        setCustomerQuery("");
                      }}
                    >
                      <span className="strong">{c.name}</span>
                      <span className="muted tiny">{c.mobile}</span>
                    </button>
                  ))}
                  {!customers.length && (
                    <div className="pad">
                      <p className="muted tiny">No customer found.</p>
                      {/[0-9]/.test(deferredCustomerQuery) && !addingCustomer && (
                        <button
                          className="btn tiny"
                          type="button"
                          onClick={() => {
                            setAddingCustomer(true);
                            setNewCustomerName("");
                            setCustomerError("");
                          }}
                        >
                          + Add new customer
                        </button>
                      )}
                      {addingCustomer && (
                        <div className="new-customer-form">
                          <p className="muted tiny">Phone: {deferredCustomerQuery}</p>
                          <input
                            placeholder="Customer name"
                            value={newCustomerName}
                            onChange={(e) => setNewCustomerName(e.target.value)}
                          />
                          {customerError && <p className="notice error">{customerError}</p>}
                          <div className="row-actions">
                            <button
                              className="btn tiny primary"
                              type="button"
                              disabled={createCustomerMutation.isPending}
                              onClick={createNewCustomer}
                            >
                              {createCustomerMutation.isPending ? "Creating…" : "Create customer"}
                            </button>
                            <button
                              className="btn tiny"
                              type="button"
                              onClick={() => setAddingCustomer(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="cart-lines">
          {!lines.length && <p className="muted pad">No items yet. Add a product to start billing.</p>}
          {lines.map((l) => (
            <div className="cart-line-block" key={`${l.productId}-${l.size}`}>
              <div className="cart-line">
                <div className="cart-line-main">
                  <p className="strong">
                    {l.name}
                    {l.custom ? " · custom" : ""}
                  </p>
                  <p className="muted small">
                    {l.size} · {formatINR(l.price)}
                    {!l.custom && l.qty > l.stock ? " · oversell" : ""}
                  </p>
                </div>
                <div className="qty">
                  <button onClick={() => setQty(l.productId, l.size, l.qty - 1)}>−</button>
                  <span>{l.qty}</span>
                  <button onClick={() => setQty(l.productId, l.size, l.qty + 1)}>+</button>
                </div>
                <p className="strong">{formatINRExact(lineNetTotal(l))}</p>
                <button className="link danger" onClick={() => removeLine(l.productId, l.size)}>
                  ✕
                </button>
              </div>
              <div className="cart-line-discount">
                <span className="muted tiny">Item discount</span>
                <select
                  value={l.discountType}
                  onChange={(e) =>
                    setLineDiscount(
                      l.productId,
                      l.size,
                      e.target.value === "percentage" ? "percentage" : "fixed",
                      l.discountValue,
                    )
                  }
                >
                  <option value="fixed">₹</option>
                  <option value="percentage">%</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={l.discountType === "percentage" ? 100 : undefined}
                  value={l.discountValue}
                  onChange={(e) =>
                    setLineDiscount(
                      l.productId,
                      l.size,
                      l.discountType,
                      Number(e.target.value) || 0,
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>

        <div className="cart-totals">
          <div className="row">
            <span>Subtotal</span>
            <span>{formatINRExact(totals.gross)}</span>
          </div>
          {totals.lineDiscount > 0 && (
            <div className="row">
              <span>Item discounts</span>
              <span>− {formatINRExact(totals.lineDiscount)}</span>
            </div>
          )}
          <div className="row">
            <label className="discount-input">
              Discount
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value === "percentage" ? "percentage" : "fixed")
                }
              >
                <option value="fixed">₹</option>
                <option value="percentage">%</option>
              </select>
              <input
                type="number"
                min={0}
                max={discountType === "percentage" ? 100 : undefined}
                value={discount}
                onChange={(e) => setDiscount(Number(e.target.value) || 0)}
              />
            </label>
            <span>− {formatINRExact(totals.discount)}</span>
          </div>
          <div className="row">
            <span>Tax (5%)</span>
            <span>{formatINRExact(totals.tax)}</span>
          </div>
          <div className="row total">
            <span>Total</span>
            <span>{formatINRExact(totals.total)}</span>
          </div>
        </div>
      </section>

      <aside className="panel checkout-panel">
        <div className="amount-card">
          <p className="muted small">Amount payable</p>
          <p className="amount">{formatINRExact(totals.total)}</p>
          <p className="muted small">
            {totals.count} item(s) · {customerName ?? "Walk-in"}
          </p>
          <p className="muted small">
            Billed by {sessionEmployee?.name ?? "—"}
          </p>
        </div>
        <div className="checkout-meta">
          <label>
            <span>Sales person</span>
            <select
              value={salesEmployeeId}
              onChange={(e) => setSalesEmployeeId(e.target.value)}
            >
              {(staff ?? (sessionEmployee ? [sessionEmployee] : [])).map(
                (member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} · {member.role.replace("_", " ")}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            <span>Invoice date</span>
            <input
              type="date"
              value={saleDate}
              max={todayIso}
              onChange={(e) => setSaleDate(e.target.value || todayIso)}
            />
          </label>
          <label>
            <span>Note (not on invoice)</span>
            <textarea
              rows={2}
              placeholder="Internal note for this order…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>
        <div className="pay-methods">
          {["Cash", "UPI", "Card", "Split"].map((method) => (
            <button
              key={method}
              className={`pay ${payMethod === method ? "active" : ""}`}
              onClick={() => setPayMethod(method)}
            >
              {method}
            </button>
          ))}
        </div>
        {isSplit && (
          <div className="split-payments">
            {["Cash", "UPI", "Card"].map((method) => (
              <label key={method}>
                <span>{method}</span>
                <input
                  type="number"
                  min={0}
                  value={splitPayments[method]}
                  onChange={(e) =>
                    setSplitPayments((previous) => ({
                      ...previous,
                      [method]: e.target.value,
                    }))
                  }
                />
              </label>
            ))}
            <p className={`muted tiny ${Math.abs(splitRemaining) <= 0.01 ? "" : "stock-out"}`}>
              {Math.abs(splitRemaining) <= 0.01
                ? "Payments balanced"
                : splitRemaining > 0
                  ? `Remaining ₹${splitRemaining.toFixed(2)}`
                  : `Over by ₹${(-splitRemaining).toFixed(2)}`}
            </p>
          </div>
        )}
        <button
          className="btn primary block"
          onClick={completeSale}
          disabled={
            !lines.length ||
            createSale.isPending ||
            (isSplit && Math.abs(splitRemaining) > 0.01)
          }
        >
          {createSale.isPending ? "Saving sale…" : "Complete sale"}
        </button>
        <button
          className="btn block"
          type="button"
          onClick={saveDraft}
          disabled={!lines.length || createSale.isPending}
        >
          Save draft
        </button>
        <p className="muted tiny center">
          Drafts don't move stock or update customer stats until completed.
        </p>
        {message && <p className={`notice ${message.kind}`}>{message.text}</p>}
        {lastSale && (
          <div className="share-links">
            <span className="muted tiny">Share invoice:</span>
            <a href={whatsappUrl(invoice)} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
            <a href={emailUrl(invoice, `Invoice ${lastSale.reference}`)}>Email</a>
            <a href={smsUrl(invoice)}>SMS</a>
          </div>
        )}
      </aside>
    </div>
  );
}
