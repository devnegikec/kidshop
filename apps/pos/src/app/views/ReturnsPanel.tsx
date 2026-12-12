import { usePosReturns } from "@shopkid/api";
import { formatINRExact } from "@shopkid/state";

const LABELS: Record<string, string> = {
  refund: "Cash refund",
  credit_note: "Credit note",
  exchange: "Exchange",
};

export function ReturnsPanel({ shopId }: { shopId: string }) {
  const { data, isLoading } = usePosReturns(shopId);
  const rows = data ?? [];

  return (
    <section className="panel returns-panel">
      <div className="panel-head">
        <h2>Returns & credit notes</h2>
        <span className="muted tiny">{rows.length} recent</span>
      </div>
      {isLoading ? (
        <p className="muted pad">Loading returns…</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Date</th>
                <th>Bill</th>
                <th>Type</th>
                <th className="right">Value</th>
                <th>Credit note</th>
                <th>Exchange</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((record) => (
                <tr key={record.id}>
                  <td className="strong">{record.reference}</td>
                  <td className="muted">
                    {new Date(record.createdAt).toLocaleDateString("en-IN", {
                      dateStyle: "medium",
                    })}
                  </td>
                  <td className="muted">#{record.saleId}</td>
                  <td>{LABELS[record.resolution] ?? record.resolution}</td>
                  <td className="right strong">{formatINRExact(record.total)}</td>
                  <td>
                    {record.creditNoteReference ? (
                      <span className="badge">{record.creditNoteReference}</span>
                    ) : (
                      <span className="muted tiny">—</span>
                    )}
                  </td>
                  <td>
                    {record.exchangeReference ? (
                      <span className="badge">{record.exchangeReference}</span>
                    ) : (
                      <span className="muted tiny">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="muted center pad">
                    No returns yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
