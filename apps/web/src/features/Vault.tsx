import { useEffect, useState } from "react";
import { impactTotals } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { watchRepairs, type RepairLog } from "../data/repairs";

/** F10 + F11: repair history and the savings / e-waste estimate from it. */
export function Vault({ fb, uid }: { fb: Fb | null; uid: string | null }) {
  const [rows, setRows] = useState<RepairLog[]>([]);
  useEffect(() => watchRepairs(fb, setRows), [fb, uid]);
  const t = impactTotals(rows.map((r) => ({ category: r.category, fixed: r.outcome === "fixed", replacementPriceUsd: r.replacementPriceUsd })));

  return (
    <main>
      <div className="panel">
        <h1>Repair history</h1>
        <p className="small muted">
          {uid ? "Synced with Firestore; works offline and syncs later." : "Not signed in: kept on this device only."}
        </p>
        <div className="grid2">
          <div><h3>Repairs fixed</h3><p style={{ fontSize: "1.6em" }}>{t.repairsFixed}</p></div>
          <div><h3>Money saved (estimate)</h3><p style={{ fontSize: "1.6em" }}>${t.savedUsd[0]}–${t.savedUsd[1]}</p></div>
          <div><h3>E-waste avoided (estimate)</h3><p style={{ fontSize: "1.6em" }}>{t.kgAvoided} kg</p></div>
        </div>
        <p className="small muted">Estimates use typical replacement prices from the repair pack and typical product weights.</p>
      </div>
      {rows.length === 0 ? (
        <div className="panel"><p className="muted">No repairs logged yet.</p></div>
      ) : (
        rows.map((r) => (
          <div className="panel" key={r.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2>{r.faultLabel}</h2>
              <span className="small muted">{new Date(r.createdAt).toLocaleString()} · {r.platform} · {r.synced ? "synced" : "pending sync"}</span>
            </div>
            <p className="muted">{r.category} · {r.outcome.replace("_", " ")}</p>
            {r.symptomSummary && <p>{r.symptomSummary}</p>}
          </div>
        ))
      )}
    </main>
  );
}
