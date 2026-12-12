import { useDeferredValue, useEffect, useRef, useState } from "react";
import {
  useImportProducts,
  useManagedProducts,
  useUpdateManagedProduct,
} from "@shopkid/api";
import type { UpdateManagedProductInput } from "@shopkid/api";
import type { ManagedProduct } from "@shopkid/schemas";
import { formatINR } from "@shopkid/state";

type DraftVariant = {
  id?: number;
  size: string;
  sku: string;
  barcode: string;
  stock: number;
  unitPrice: number;
};

type ProductDraft = {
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
  variants: DraftVariant[];
};

const SAMPLE_HEADERS = [
  "Product",
  "Variant",
  "Category",
  "Barcode",
  "Unit Price",
  "Price with Tax",
  "Tax",
  "Qty",
  "Show Online",
  "Purchase Unit Price",
  "Description",
  "Sku Id",
  "Product Code",
  "Not For Sale",
];

const SAMPLE_ROW = [
  "Kids Cotton T-Shirt",
  "4 year",
  "Tops",
  "8901234567890",
  "499",
  "524",
  "5",
  "12",
  "1",
  "300",
  "Soft cotton tee",
  "SKU-TSHIRT-4Y",
  "P-1001",
  "0",
];

function downloadSample() {
  const csv = [SAMPLE_HEADERS, SAMPLE_ROW]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "products-sample.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function emptyDraft(product: ManagedProduct): ProductDraft {
  return {
    name: product.name,
    category: product.category,
    description: product.description,
    unitPrice: product.unitPrice,
    priceWithTax: product.priceWithTax,
    taxPercent: product.taxPercent,
    isOnline: product.isOnline,
    isNotForSale: product.isNotForSale,
    brand: product.brand,
    color: product.color,
    ageRange: product.ageRange,
    sizeSystem: product.sizeSystem,
    fit: product.fit,
    material: product.material,
    care: product.care,
    occasion: product.occasion,
    season: product.season,
    gender: product.gender,
    safetyInfo: product.safetyInfo,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      size: variant.size,
      sku: variant.sku ?? "",
      barcode: variant.barcode ?? "",
      stock: variant.stock,
      unitPrice: variant.unitPrice,
    })),
  };
}

export function ProductView({ shopId }: { shopId: string }) {
  const PAGE_SIZE = 20;
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [deferredSearch]);

  const { data, isLoading } = useManagedProducts(
    shopId,
    deferredSearch,
    page,
    PAGE_SIZE,
  );
  const products = data?.items ?? [];
  const total = data?.total ?? 0;

  const updateProduct = useUpdateManagedProduct();
  const importProducts = useImportProducts();

  const [editing, setEditing] = useState<ManagedProduct | null>(null);
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [saveError, setSaveError] = useState("");

  const [showUpload, setShowUpload] = useState(false);
  const [dryRun, setDryRun] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const openEditor = (product: ManagedProduct) => {
    setEditing(product);
    setDraft(emptyDraft(product));
    setSaveError("");
  };

  const patchDraft = (patch: Partial<ProductDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const patchVariant = (index: number, patch: Partial<DraftVariant>) =>
    setDraft((current) =>
      current
        ? {
            ...current,
            variants: current.variants.map((variant, i) =>
              i === index ? { ...variant, ...patch } : variant,
            ),
          }
        : current,
    );

  const addVariant = () =>
    setDraft((current) =>
      current
        ? {
            ...current,
            variants: [
              ...current.variants,
              {
                size: "One Size",
                sku: "",
                barcode: "",
                stock: 0,
                unitPrice: current.unitPrice,
              },
            ],
          }
        : current,
    );

  const removeVariant = (index: number) =>
    setDraft((current) =>
      current
        ? {
            ...current,
            variants: current.variants.filter((_, i) => i !== index),
          }
        : current,
    );

  const saveProduct = () => {
    if (!editing || !draft) return;
    if (!draft.name.trim()) {
      setSaveError("Product name is required");
      return;
    }
    if (!draft.variants.length) {
      setSaveError("Add at least one variant");
      return;
    }
    if (draft.variants.some((variant) => !variant.size.trim())) {
      setSaveError("Every variant needs a size");
      return;
    }

    const input: UpdateManagedProductInput = {
      ...draft,
      name: draft.name.trim(),
      variants: draft.variants.map((variant) => ({
        id: variant.id,
        size: variant.size.trim(),
        sku: variant.sku.trim() || null,
        barcode: variant.barcode.trim() || null,
        stock: Math.max(0, Math.round(variant.stock)),
        unitPrice: Number(variant.unitPrice) || 0,
      })),
    };
    updateProduct.mutate(
      { productId: editing.id, input },
      {
        onSuccess: () => {
          setEditing(null);
          setDraft(null);
          setSaveError("");
        },
        onError: (error) => setSaveError(error.message),
      },
    );
  };

  const runUpload = () => {
    if (!selectedFile) return;
    importProducts.mutate(
      { shopId, file: selectedFile, dryRun },
      {
        onSuccess: () => {
          setSelectedFile(null);
          if (fileInput.current) fileInput.current.value = "";
        },
      },
    );
  };

  const report = importProducts.data;

  return (
    <div className="products-view">
      <section className="panel">
        <div className="panel-head">
          <h2>Products · {shopId.toUpperCase()}</h2>
          <div className="panel-head-actions">
            <input
              className="search compact"
              placeholder="Search name or category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              className="btn tiny"
              type="button"
              onClick={() => setShowUpload((open) => !open)}
            >
              Bulk upload
            </button>
          </div>
        </div>

        {showUpload && (
          <div className="bulk-upload">
            <div className="bulk-upload-row">
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
              <label className="check">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                />
                Dry run
              </label>
              <button
                className="btn tiny primary"
                type="button"
                disabled={!selectedFile || importProducts.isPending}
                onClick={runUpload}
              >
                {importProducts.isPending ? "Uploading…" : "Upload CSV"}
              </button>
              <button className="btn tiny" type="button" onClick={downloadSample}>
                Download sample CSV
              </button>
            </div>
            <p className="muted tiny">
              CSV is variant-level: one row per product + size. Existing products are
              matched by name and updated; new ones are created.
            </p>
            {importProducts.isError && (
              <p className="notice error">{(importProducts.error as Error).message}</p>
            )}
            {report && (
              <div className="import-report">
                <p className="strong">
                  {report.dry_run ? "Dry run" : "Import"} · {report.rows_read} rows ·{" "}
                  {report.created} created · {report.updated} updated ·{" "}
                  {report.skipped} skipped
                </p>
                {report.errors.length > 0 && (
                  <div className="import-errors">
                    {report.errors.slice(0, 8).map((error) => (
                      <p key={`${error.row}-${error.message}`} className="notice error">
                        Row {error.row}: {error.message}
                      </p>
                    ))}
                    {report.errors.length > 8 && (
                      <p className="muted tiny">
                        +{report.errors.length - 8} more errors
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {isLoading ? (
          <p className="muted pad">Loading products…</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="right">Price</th>
                  <th>Variants</th>
                  <th className="right">Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const stock = product.variants.reduce(
                    (sum, variant) => sum + Math.max(variant.stock, 0),
                    0,
                  );
                  return (
                    <tr key={product.id}>
                      <td>
                        <p className="strong">{product.name}</p>
                        {product.brand && (
                          <p className="muted tiny">{product.brand}</p>
                        )}
                      </td>
                      <td className="muted">{product.category || "—"}</td>
                      <td className="right strong">{formatINR(product.unitPrice)}</td>
                      <td>
                        <span className="badge">{product.variants.length}</span>
                        <span className="muted tiny">
                          {" "}
                          {product.variants.map((variant) => variant.size).join(", ")}
                        </span>
                      </td>
                      <td className="right">{stock}</td>
                      <td>
                        {product.isNotForSale ? (
                          <span className="badge danger">Not for sale</span>
                        ) : product.isOnline ? (
                          <span className="badge mint">Online</span>
                        ) : (
                          <span className="badge">In store</span>
                        )}
                      </td>
                      <td>
                        <button className="btn tiny" onClick={() => openEditor(product)}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!products.length && (
                  <tr>
                    <td colSpan={7} className="muted center pad">
                      No products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="pager">
          <span className="muted tiny">
            {total
              ? `${(data?.offset ?? 0) + 1}–${Math.min((data?.offset ?? 0) + PAGE_SIZE, total)} of ${total}`
              : "0"}{" "}
            products
          </span>
          <div className="pager-buttons">
            <button className="btn tiny" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </button>
            <span className="muted tiny">Page {page}</span>
            <button
              className="btn tiny"
              disabled={page * PAGE_SIZE >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {editing && draft && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div
            className="modal-card product-edit-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <h2>Edit product · {editing.name}</h2>
              <button className="link" onClick={() => setEditing(null)}>
                ✕
              </button>
            </div>

            <div className="product-form-grid">
              <label>
                <span>Name</span>
                <input value={draft.name} onChange={(e) => patchDraft({ name: e.target.value })} />
              </label>
              <label>
                <span>Category</span>
                <input
                  value={draft.category}
                  onChange={(e) => patchDraft({ category: e.target.value })}
                />
              </label>
              <label>
                <span>Brand</span>
                <input value={draft.brand} onChange={(e) => patchDraft({ brand: e.target.value })} />
              </label>
              <label>
                <span>Color</span>
                <input value={draft.color} onChange={(e) => patchDraft({ color: e.target.value })} />
              </label>
              <label>
                <span>Age range</span>
                <input
                  value={draft.ageRange}
                  onChange={(e) => patchDraft({ ageRange: e.target.value })}
                />
              </label>
              <label>
                <span>Gender</span>
                <select
                  value={draft.gender}
                  onChange={(e) => patchDraft({ gender: e.target.value })}
                >
                  <option value="unisex">Unisex</option>
                  <option value="girls">Girls</option>
                  <option value="boys">Boys</option>
                </select>
              </label>
              <label>
                <span>Size system</span>
                <input
                  value={draft.sizeSystem}
                  onChange={(e) => patchDraft({ sizeSystem: e.target.value })}
                />
              </label>
              <label>
                <span>Fit</span>
                <input value={draft.fit} onChange={(e) => patchDraft({ fit: e.target.value })} />
              </label>
              <label>
                <span>Material</span>
                <input
                  value={draft.material}
                  onChange={(e) => patchDraft({ material: e.target.value })}
                />
              </label>
              <label>
                <span>Care</span>
                <input value={draft.care} onChange={(e) => patchDraft({ care: e.target.value })} />
              </label>
              <label>
                <span>Occasion</span>
                <input
                  value={draft.occasion}
                  onChange={(e) => patchDraft({ occasion: e.target.value })}
                />
              </label>
              <label>
                <span>Season</span>
                <input
                  value={draft.season}
                  onChange={(e) => patchDraft({ season: e.target.value })}
                />
              </label>
              <label>
                <span>Unit price ₹</span>
                <input
                  type="number"
                  min={0}
                  value={draft.unitPrice}
                  onChange={(e) => patchDraft({ unitPrice: Number(e.target.value) || 0 })}
                />
              </label>
              <label>
                <span>Price with tax ₹</span>
                <input
                  type="number"
                  min={0}
                  value={draft.priceWithTax}
                  onChange={(e) => patchDraft({ priceWithTax: Number(e.target.value) || 0 })}
                />
              </label>
              <label>
                <span>Tax %</span>
                <input
                  type="number"
                  min={0}
                  value={draft.taxPercent}
                  onChange={(e) => patchDraft({ taxPercent: Number(e.target.value) || 0 })}
                />
              </label>
              <label>
                <span>Safety info</span>
                <input
                  value={draft.safetyInfo}
                  onChange={(e) => patchDraft({ safetyInfo: e.target.value })}
                />
              </label>
              <label className="full">
                <span>Description</span>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(e) => patchDraft({ description: e.target.value })}
                />
              </label>
            </div>

            <div className="product-toggles">
              <label className="check">
                <input
                  type="checkbox"
                  checked={draft.isOnline}
                  onChange={(e) => patchDraft({ isOnline: e.target.checked })}
                />
                Show online
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={draft.isNotForSale}
                  onChange={(e) => patchDraft({ isNotForSale: e.target.checked })}
                />
                Not for sale
              </label>
            </div>

            <div className="variant-editor">
              <div className="panel-head">
                <h3>Variants</h3>
                <button className="btn tiny" type="button" onClick={addVariant}>
                  + Add variant
                </button>
              </div>
              <div className="variant-rows">
                {draft.variants.map((variant, index) => (
                  <div className="variant-row" key={variant.id ?? `new-${index}`}>
                    <label>
                      <span>Size</span>
                      <input
                        value={variant.size}
                        onChange={(e) => patchVariant(index, { size: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>SKU</span>
                      <input
                        value={variant.sku}
                        onChange={(e) => patchVariant(index, { sku: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>Barcode</span>
                      <input
                        value={variant.barcode}
                        onChange={(e) => patchVariant(index, { barcode: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>Stock</span>
                      <input
                        type="number"
                        min={0}
                        value={variant.stock}
                        onChange={(e) =>
                          patchVariant(index, { stock: Number(e.target.value) || 0 })
                        }
                      />
                    </label>
                    <label>
                      <span>Price ₹</span>
                      <input
                        type="number"
                        min={0}
                        value={variant.unitPrice}
                        onChange={(e) =>
                          patchVariant(index, { unitPrice: Number(e.target.value) || 0 })
                        }
                      />
                    </label>
                    <button
                      className="link danger"
                      type="button"
                      onClick={() => removeVariant(index)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {!draft.variants.length && (
                  <p className="muted tiny pad">No variants. Add one to continue.</p>
                )}
              </div>
            </div>

            {saveError && <p className="notice error">{saveError}</p>}
            <div className="row-actions">
              <button
                className="btn primary"
                type="button"
                onClick={saveProduct}
                disabled={updateProduct.isPending}
              >
                {updateProduct.isPending ? "Saving…" : "Save product"}
              </button>
              <button className="btn" type="button" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
