import { useDeferredValue, useState } from "react";
import { useCreatePosReturn, useProducts } from "@shopkid/api";
import type { PosReturnRecord } from "@shopkid/api";
import type { PosSale } from "@shopkid/schemas";
import { formatINRExact } from "@shopkid/state";

type Resolution = "refund" | "credit_note" | "exchange";

type ExchangeLine = {
  productId: string;
  productName: string;
  size: string;
  qty: number;
  unitPrice: number;
};

export function ReturnModal({
  sale,
  shopId,
  allowCashRefund,
  onClose,
  onSuccess,
}: {
  sale: PosSale;
  shopId: string;
  allowCashRefund: boolean;
  onClose: () => void;
  onSuccess: (record: PosReturnRecord) => void;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [resolution, setResolution] = useState<Resolution>(
    allowCashRefund ? "refund" : "credit_note",
  );
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [exchangeLines, setExchangeLines] = useState<ExchangeLine[]>([]);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const { data: productPage } = useProducts(shopId, deferredSearch, 1, 6);
  const createReturn = useCreatePosReturn();
  const [error, setError] = useState("");

  const returnable = sale.lines
    .map((line) => ({
      ...line,
      remaining: line.qty - (line.returnedQty ?? 0),
    }))
    .filter((line) => line.remaining > 0);

  const returnTotal = returnable.reduce((sum, line) => {
    const qty = quantities[line.id] ?? 0;
    return sum + (line.lineTotal / line.qty) * qty;
  }, 0);
  const exchangeTotal = exchangeLines.reduce(
    (sum, line) => sum + line.unitPrice * line.qty * 1.05,
    0,
  );
  const difference = Math.round((returnTotal - exchangeTotal) * 100) / 100;

  const setQty = (lineId: string, qty: number, max: number) =>
    setQuantities((current) => ({
      ...current,
      [lineId]: Math.max(0, Math.min(qty, max)),
    }));

  const addExchangeProduct = (productId: string) => {
    const product = productPage?.items.find((item) => item.id === productId);
    if (!product) return;
    const size =
      product.variants.find((variant) => variant.stock > 0)?.size ??
      product.sizes[0];
    setExchangeLines((current) => {
      const existing = current.find(
        (line) => line.productId === product.id && line.size === size,
      );
      if (existing) {
        return current.map((line) =>
          line === existing ? { ...line, qty: line.qty + 1 } : line,
        );
      }
      return [
        ...current,
        {
          productId: product.id,
          productName: product.name,
          size,
          qty: 1,
          unitPrice: product.price,
        },
      ];
    });
  };

  const submit = () => {
    setError("");
    const lines = returnable
      .filter((line) => (quantities[line.id] ?? 0) > 0)
      .map((line) => ({ lineId: Number(line.id), qty: quantities[line.id] }));
    if (!lines.length) {
      setError("Select at least one item and quantity to return");
      return;
    }
    if (resolution === "refund" && !allowCashRefund) {
      setError("Cash refunds are disabled in POS settings");
      return;
    }
    if (resolution === "exchange" && !exchangeLines.length) {
      setError("Add replacement items for the exchange");
      return;
    }
    createReturn.mutate(
      {
        saleId: sale.id,
        shopId,
        input: {
          lines,
          resolution,
          reason,
          note,
          exchangeItems: exchangeLines.map((line) => ({
            productId: line.productId,
            size: line.size,
            qty: line.qty,
            unitPrice: line.unitPrice,
          })),
        },
      },
      {
        onSuccess,
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card return-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <h2>Return · {sale.reference}</h2>
          <button className="link" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="return-lines">
          {returnable.map((line) => (
            <div className="return-line" key={line.id}>
              <div>
                <strong>{line.productName}</strong>
                <span className="muted tiny"> · {line.size}</span>
                <p className="muted tiny">
                  Sold {line.qty} · already returned {line.returnedQty ?? 0}
                </p>
              </div>
              <div className="inline-fields">
                <input
                  type="number"
                  min={0}
                  max={line.remaining}
                  value={quantities[line.id] ?? 0}
                  onChange={(e) =>
                    setQty(line.id, Number(e.target.value) || 0, line.remaining)
                  }
                />
                <span className="muted tiny">of {line.remaining}</span>
              </div>
            </div>
          ))}
          {!returnable.length && (
            <p className="muted pad">All items on this bill have been returned.</p>
          )}
        </div>

        <div className="resolution-row">
          {(
            [
              ["refund", "Refund cash"],
              ["credit_note", "Credit note"],
              ["exchange", "Exchange"],
            ] as [Resolution, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`preset-chip ${resolution === value ? "active" : ""}`}
              disabled={value === "refund" && !allowCashRefund}
              onClick={() => setResolution(value)}
              title={
                value === "refund" && !allowCashRefund
                  ? "Cash refunds are disabled in POS settings"
                  : undefined
              }
            >
              {label}
            </button>
          ))}
        </div>
        {!allowCashRefund && (
          <p className="muted tiny">
            Cash refunds are disabled. Use a credit note or exchange.
          </p>
        )}

        {resolution === "exchange" && (
          <div className="exchange-picker">
            <div className="panel-head">
              <h3>Replacement items</h3>
              <input
                className="search compact"
                placeholder="Search products…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="exchange-results">
              {(productPage?.items ?? []).map((product) => (
                <button
                  key={product.id}
                  type="button"
                  className="exchange-option"
                  onClick={() => addExchangeProduct(product.id)}
                >
                  <span>{product.name}</span>
                  <span className="muted tiny">{formatINRExact(product.price)}</span>
                </button>
              ))}
            </div>
            <div className="exchange-lines">
              {exchangeLines.map((line) => (
                <div className="return-line" key={`${line.productId}-${line.size}`}>
                  <span>
                    {line.productName} · {line.size}
                  </span>
                  <div className="inline-fields">
                    <input
                      type="number"
                      min={1}
                      value={line.qty}
                      onChange={(e) =>
                        setExchangeLines((current) =>
                          current.map((item) =>
                            item === line
                              ? { ...item, qty: Math.max(1, Number(e.target.value) || 1) }
                              : item,
                          ),
                        )
                      }
                    />
                    <button
                      className="link danger"
                      type="button"
                      onClick={() =>
                        setExchangeLines((current) =>
                          current.filter((item) => item !== line),
                        )
                      }
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
              {!exchangeLines.length && (
                <p className="muted tiny">No replacement items added.</p>
              )}
            </div>
          </div>
        )}

        <div className="modal-grid">
          <label>
            <span>Reason</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <label>
            <span>Note</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>

        <div className="return-summary">
          <div>
            <span>Return value</span>
            <span>{formatINRExact(returnTotal)}</span>
          </div>
          {resolution === "exchange" && (
            <div>
              <span>Exchange value</span>
              <span>{formatINRExact(exchangeTotal)}</span>
            </div>
          )}
          {resolution === "exchange" && (
            <div className="strong">
              <span>{difference >= 0 ? "Refund / credit" : "Customer pays"}</span>
              <span>{formatINRExact(Math.abs(difference))}</span>
            </div>
          )}
        </div>

        {error && <p className="notice error">{error}</p>}
        <div className="row-actions">
          <button
            className="btn primary"
            type="button"
            onClick={submit}
            disabled={createReturn.isPending || !returnable.length}
          >
            {createReturn.isPending ? "Processing…" : "Complete return"}
          </button>
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
