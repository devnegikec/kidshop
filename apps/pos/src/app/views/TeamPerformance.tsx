import { useState } from "react";
import { useSetSalesTarget, useTeamSalesSummary } from "@shopkid/api";
import { formatINR, useAuthStore } from "@shopkid/state";

function currentPeriod() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function TeamPerformance({ shopId }: { shopId: string }) {
  const [period, setPeriod] = useState(currentPeriod);
  const { data, isLoading } = useTeamSalesSummary(shopId, period);
  const setTarget = useSetSalesTarget();
  const permissions = useAuthStore(
    (s) => s.session?.employee.permissions ?? [],
  );
  const canManageTargets = permissions.some((permission) =>
    ["staff.manage", "settings.manage"].includes(permission),
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const rows = data ?? [];
  const totalRevenue = rows.reduce((sum, row) => sum + row.revenue, 0);

  const saveTarget = (employeeId: string) => {
    const raw = drafts[employeeId];
    if (raw === undefined || raw.trim() === "") return;
    setTarget.mutate({
      shopId,
      employeeId,
      period,
      targetAmount: Math.max(0, Number(raw) || 0),
    });
  };

  return (
    <section className="panel team-panel">
      <div className="panel-head">
        <h2>Team performance</h2>
        <div className="panel-head-actions">
          <label className="month-picker">
            <span className="muted tiny">Month</span>
            <input
              type="month"
              className="date-input"
              value={period}
              onChange={(e) => setPeriod(e.target.value || currentPeriod())}
            />
          </label>
          <span className="muted tiny">Team total {formatINR(totalRevenue)}</span>
        </div>
      </div>

      {isLoading ? (
        <p className="muted pad">Loading team sales…</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sales person</th>
                <th>Role</th>
                <th className="right">Orders</th>
                <th className="right">Sales</th>
                <th className="right">Target</th>
                <th>Achieved</th>
                {canManageTargets && <th>Set target</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.employeeId}>
                  <td className="strong">{row.name}</td>
                  <td className="muted">{row.role.replace("_", " ")}</td>
                  <td className="right">{row.orders}</td>
                  <td className="right strong">{formatINR(row.revenue)}</td>
                  <td className="right">
                    {row.targetAmount > 0 ? formatINR(row.targetAmount) : "—"}
                  </td>
                  <td>
                    {row.targetAmount > 0 ? (
                      <div className="progress-cell">
                        <div className="progress-track">
                          <span
                            className={row.achievedPercent >= 100 ? "done" : ""}
                            style={{ width: `${Math.min(row.achievedPercent, 100)}%` }}
                          />
                        </div>
                        <span className="muted tiny">{row.achievedPercent}%</span>
                      </div>
                    ) : (
                      <span className="muted tiny">No target</span>
                    )}
                  </td>
                  {canManageTargets && (
                    <td>
                      <div className="inline-fields">
                        <input
                          type="number"
                          min={0}
                          placeholder="Target ₹"
                          value={drafts[row.employeeId] ?? ""}
                          onChange={(e) =>
                            setDrafts((current) => ({
                              ...current,
                              [row.employeeId]: e.target.value,
                            }))
                          }
                        />
                        <button
                          className="btn tiny"
                          type="button"
                          disabled={setTarget.isPending}
                          onClick={() => saveTarget(row.employeeId)}
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td
                    colSpan={canManageTargets ? 7 : 6}
                    className="muted center pad"
                  >
                    No team members.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {setTarget.isError && (
        <p className="notice error">{(setTarget.error as Error).message}</p>
      )}
    </section>
  );
}
