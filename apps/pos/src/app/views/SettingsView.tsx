import { useEffect, useState } from "react";
import { usePosSettings, useUpdatePosSettings } from "@shopkid/api";

export function SettingsView({ shopId }: { shopId: string }) {
  const { data, isLoading } = usePosSettings(shopId);
  const updateSettings = useUpdatePosSettings();
  const [allowCashRefund, setAllowCashRefund] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setAllowCashRefund(data.allowCashRefund);
  }, [data]);

  const save = () => {
    setSaved(false);
    updateSettings.mutate(
      { shopId, allowCashRefund },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <div className="settings-view">
      <section className="panel">
        <div className="panel-head">
          <h2>POS settings · {shopId.toUpperCase()}</h2>
        </div>
        {isLoading ? (
          <p className="muted pad">Loading settings…</p>
        ) : (
          <div className="settings-body">
            <label className="setting-row">
              <div>
                <p className="strong">Allow cash refunds on returns</p>
                <p className="muted tiny">
                  When off, returns can only be settled with a credit note or an
                  exchange.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowCashRefund}
                onChange={(e) => setAllowCashRefund(e.target.checked)}
              />
            </label>

            {updateSettings.isError && (
              <p className="notice error">
                {(updateSettings.error as Error).message}
              </p>
            )}
            {saved && <p className="notice success">Settings saved.</p>}

            <div className="row-actions">
              <button
                className="btn primary"
                type="button"
                onClick={save}
                disabled={updateSettings.isPending}
              >
                {updateSettings.isPending ? "Saving…" : "Save settings"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
