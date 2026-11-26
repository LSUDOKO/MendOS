import { useSyncExternalStore } from "react";
import { ledger } from "../ai/ledger";
import { Badge } from "../ui/Badge";

/** F6: "How this answer was made". */
export function LedgerDrawer({ onClose }: { onClose: () => void }) {
  const rows = useSyncExternalStore(ledger.subscribe, ledger.all);
  return (
    <aside className="drawer" aria-label="Routing Ledger">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>How answers were made</h2>
        <button onClick={onClose} aria-label="Close ledger">Close</button>
      </div>
      <p className="small muted">
        Every AI call and offline decision. The source badge is the Firebase SDK's own <code>inferenceSource</code>; when no SDK call ran it says OFFLINE PACK or RULES.
      </p>
      <div className="row" style={{ marginBottom: 8 }}>
        <button onClick={ledger.export} disabled={!rows.length}>Export JSON</button>
        <button onClick={ledger.clear} disabled={!rows.length}>Clear</button>
      </div>
      {rows.length === 0 ? (
        <p className="muted">No calls yet.</p>
      ) : (
        <table>
          <thead><tr><th>When / source</th><th>Why</th><th>Data</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>
                  {new Date(r.ts).toLocaleTimeString()}<br />
                  <Badge source={r.inferenceSource} /><br />
                  <span className="muted">{r.feature} · {r.requestedMode ?? r.route}</span>
                </td>
                <td>{r.reason}{r.uncertainty !== null && <><br /><span className="muted">uncertainty {r.uncertainty}</span></>}</td>
                <td>
                  kept {r.bytesKept.toLocaleString()} B<br />sent {r.bytesSent.toLocaleString()} B<br />
                  {r.latencyMs} ms{r.schemaValid !== null && <><br />schema {r.schemaValid ? "valid" : "invalid"}</>}
                  {r.model && <><br /><span className="muted">{r.model}</span></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </aside>
  );
}
