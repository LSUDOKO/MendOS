import { useEffect, useState } from "react";
import { DEVICE_TYPES, impactTotals, type DeviceType } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { watchRepairs, type RepairLog } from "../data/repairs";
import { addAsset, loadCustomPacks, removeAsset, saveCustomPack, watchAssets, type HomeAsset } from "../data/assets";
import { compileRepairPack, extractManualTroubleshooting, type GroundedPlace, type ManualExtractResult } from "../ai/cloudPipelines";
import { ListenMode } from "./ListenMode";

/** F10 + F11 + F7 (pack compiler) + F13 (manual deep dive) + R7 (Listen Mode). */
export function Vault({ fb, uid }: { fb: Fb | null; uid: string | null }) {
  const [rows, setRows] = useState<RepairLog[]>([]);
  const [assets, setAssets] = useState<HomeAsset[]>([]);
  const [cat, setCat] = useState<DeviceType>("router");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [compileBusy, setCompileBusy] = useState(false);
  const [compileMsg, setCompileMsg] = useState("");
  const [compileSources, setCompileSources] = useState<GroundedPlace[]>([]);
  const [customPackCount, setCustomPackCount] = useState(() => loadCustomPacks().length);

  // F13 manual extract state
  const [manualDevice, setManualDevice] = useState("Front-load washer");
  const [manualText, setManualText] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const [manualErr, setManualErr] = useState("");
  const [manualRes, setManualRes] = useState<ManualExtractResult | null>(null);

  useEffect(() => watchRepairs(fb, setRows), [fb, uid]);
  useEffect(() => watchAssets(fb, setAssets), [fb, uid]);
  const t = impactTotals(rows.map((r) => ({ category: r.category, fixed: r.outcome === "fixed", replacementPriceUsd: r.replacementPriceUsd })));

  const onAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand.trim() || !model.trim()) return;
    await addAsset(fb, { category: cat, brand: brand.trim(), model: model.trim() });
    setBrand("");
    setModel("");
  };

  const onCompilePack = async (a: HomeAsset) => {
    if (!fb) return setCompileMsg("Firebase is not configured.");
    if (!navigator.onLine) return setCompileMsg("Reconnect to the internet to compile an offline pack.");
    setCompileBusy(true);
    setCompileMsg("");
    setCompileSources([]);
    try {
      const r = await compileRepairPack(fb, { category: a.category, brand: a.brand, model: a.model });
      if (r.pack) {
        saveCustomPack(fb, r.pack);
        setCustomPackCount(loadCustomPacks().length);
      }
      setCompileMsg(r.summary);
      setCompileSources(r.sources);
    } catch (err) {
      setCompileMsg((err as Error).message || "Pack compile failed.");
    } finally {
      setCompileBusy(false);
    }
  };

  const onAnalyzeManual = async (pdfFile?: File) => {
    if (!fb) return setManualErr("Firebase is not configured.");
    if (!navigator.onLine) return setManualErr("Reconnect to analyze a manual in the cloud.");
    setManualBusy(true);
    setManualErr("");
    try {
      let pdfBase64: string | undefined;
      if (pdfFile) {
        const buf = await pdfFile.arrayBuffer();
        let bin = "";
        new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
        pdfBase64 = btoa(bin);
      }
      setManualRes(await extractManualTroubleshooting(fb, {
        deviceLabel: manualDevice,
        faultSummary: "general troubleshooting",
        pdfBase64,
        manualText: manualText.trim() || undefined,
      }));
    } catch (err) {
      setManualErr((err as Error).message || "Manual extraction failed.");
    } finally {
      setManualBusy(false);
    }
  };

  const exportCafeSummary = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      impactEstimate: t,
      assets: assets.map(({ category, brand: b, model: m }) => ({ category, brand: b, model: m })),
      recentRepairs: rows.slice(0, 20),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mendos-repair-cafe-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <main>
      <div className="panel">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h1>Repair history &amp; impact</h1>
          <button type="button" onClick={exportCafeSummary}>Export repair-café summary</button>
        </div>
        <p className="small muted">
          {uid ? "Synced with Firestore; works offline and syncs later." : "Not signed in: kept on this device only."}
        </p>
        <div className="grid2">
          <div><h3>Repairs fixed</h3><p style={{ fontSize: "1.6em" }}>{t.repairsFixed}</p></div>
          <div><h3>Money saved (estimate)</h3><p style={{ fontSize: "1.6em" }}>${t.savedUsd[0]}–${t.savedUsd[1]}</p></div>
          <div><h3>E-waste avoided (estimate)</h3><p style={{ fontSize: "1.6em" }}>{t.kgAvoided} kg</p></div>
          <div><h3>Offline packs on device</h3><p style={{ fontSize: "1.6em" }}>{4 + customPackCount}</p></div>
        </div>
        <p className="small muted">Estimates use typical replacement prices from the repair pack and typical product weights.</p>
      </div>

      <div className="panel">
        <h2>Home Asset Vault &amp; Offline Pack Compiler</h2>
        <p className="small muted">Register devices at home, then compile a Search-grounded offline repair pack while online.</p>
        <form onSubmit={(e) => void onAddAsset(e)} className="row" style={{ marginTop: 8 }}>
          <select value={cat} onChange={(e) => setCat(e.target.value as DeviceType)} aria-label="Asset category">
            {DEVICE_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <input type="text" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand (e.g. TP-Link)" aria-label="Brand" />
          <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model (e.g. Archer AX55)" aria-label="Model" />
          <button type="submit" className="primary">Add device</button>
        </form>
        {compileMsg && <p className="notice" style={{ marginTop: 8 }}>{compileMsg}</p>}
        {compileSources.length > 0 && (
          <ul className="small" style={{ marginTop: 4 }}>
            {compileSources.map((s) => <li key={s.uri}><a href={s.uri} target="_blank" rel="noreferrer">{s.title}</a></li>)}
          </ul>
        )}
        {assets.length > 0 && (
          <div style={{ marginTop: 10 }}>
            {assets.map((a) => (
              <div key={a.id} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderTop: "1px solid var(--line)" }}>
                <span><b>{a.brand} {a.model}</b> <span className="small muted">({a.category})</span></span>
                <div className="row">
                  <button type="button" disabled={compileBusy} onClick={() => void onCompilePack(a)}>
                    {compileBusy ? "Compiling…" : "Compile offline pack"}
                  </button>
                  <button type="button" className="link" onClick={() => void removeAsset(fb, a.id)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Service-manual deep dive (PDF / text)</h2>
        <p className="small muted">Upload a manual PDF or paste troubleshooting text. Photos and personal details are never sent.</p>
        <div className="grid2" style={{ marginTop: 8 }}>
          <div>
            <label htmlFor="manual-dev">Device name</label>
            <input id="manual-dev" type="text" value={manualDevice} onChange={(e) => setManualDevice(e.target.value)} />
          </div>
          <div>
            <label htmlFor="manual-pdf">Upload PDF manual (optional)</label>
            <input id="manual-pdf" type="file" accept="application/pdf" disabled={manualBusy}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void onAnalyzeManual(f); }} />
          </div>
        </div>
        <textarea
          style={{ marginTop: 8 }}
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder="Or paste error-code / troubleshooting section text here…"
          aria-label="Manual text"
        />
        <button type="button" className="primary" style={{ marginTop: 8 }} disabled={manualBusy || !manualText.trim()} onClick={() => void onAnalyzeManual()}>
          {manualBusy ? "Extracting…" : "Extract troubleshooting table"}
        </button>
        {manualErr && <p role="alert" className="small" style={{ color: "var(--danger)", marginTop: 8 }}>{manualErr}</p>}
        {manualRes && (
          <div className="notice" style={{ marginTop: 10 }}>
            <p><b>Summary:</b> {manualRes.summary}</p>
            {manualRes.errorCodes.length > 0 && (
              <ul>{manualRes.errorCodes.map((c) => <li key={c.code}><b>{c.code}:</b> {c.meaning}</li>)}</ul>
            )}
            {manualRes.parts.length > 0 && <p className="small"><b>Parts:</b> {manualRes.parts.join(", ")}</p>}
            {manualRes.checks.length > 0 && <p className="small"><b>Checks:</b> {manualRes.checks.join(" → ")}</p>}
          </div>
        )}
      </div>

      <ListenMode />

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
