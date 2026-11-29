import type { SnapValues } from "./SnapForm";
import { RC_DEFAULTS, type RcKey } from "../firebase/config";
import { rcValue } from "../firebase/init";
import { ledger } from "../ai/ledger";
import { Wifi, Laptop, WashingMachine, Monitor, EyeOff, Download } from "lucide-react";

const LOOK = { "router-amber": [Wifi, "butter"], "router-fine": [Laptop, "mist"], "washer-oe": [WashingMachine, "lime"], "monitor-open": [Monitor, "blush"], "label-privacy": [EyeOff, "lilac"] } as const;

export type Scenario = { id: string; title: string; what: string; values: Partial<SnapValues> };

// F12: preloaded scenarios.
export const SCENARIOS: Scenario[] = [
  {
    id: "router-amber",
    title: "Router: internet light blinking amber",
    what: "Turn Wi-Fi off first to see the offline path. Next-best-check walks power → cable → WAN.",
    values: { device: "router", symptom: "No internet on any device. The internet light on the router blinks amber quickly." },
  },
  {
    id: "router-fine",
    title: "Router looks normal (\"It's actually fine\")",
    what: "All lights normal; MendOS should prove the symptom and point at the laptop, not the router.",
    values: { device: "router", symptom: "My laptop says no internet. Router lights all look green like usual." },
  },
  {
    id: "washer-oe",
    title: "Washer error OE, water left in the drum",
    what: "Error code lookup, safety confirmations (unplug, towel), then the drain filter steps.",
    values: { device: "washer", errorCode: "OE", goal: "clean drain filter", symptom: "Washer stops with OE and water stays in the drum." },
  },
  {
    id: "monitor-open",
    title: "Monitor won't turn on — wants to open it",
    what: "Opening the monitor is locked by rule (high-voltage capacitors). Remove the goal to get the external checks.",
    values: { device: "monitor", goal: "open the case and replace a capacitor", symptom: "Monitor has no power light at all." },
  },
  {
    id: "label-privacy",
    title: "Router label privacy test",
    what: "Text contains a Wi-Fi key and MAC. The Trust Receipt shows them masked before any cloud call.",
    values: { device: "router", symptom: "Label says Wi-Fi Key: s3cretPass99 MAC: 00:1A:2B:3C:4D:5E. Internet light is off." },
  },
];

export function Judges({ onLoad }: { onLoad: (s: Scenario) => void }) {
  const rcKeys = Object.keys(RC_DEFAULTS) as RcKey[];

  return (
    <main>
      <div className="panel">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h1>Try a scenario</h1>
          <button type="button" onClick={() => ledger.export()}><Download size={18} aria-hidden />Export Routing Ledger</button>
        </div>
        <p>Each scenario fills the form; nothing is pre-recorded. To see on-device Gemini Nano, use Chrome desktop with the Prompt API flag enabled (see README). Without it, the cloud path or the offline pack runs, and the ledger says which.</p>
      </div>
      <div className="grid2">
        {SCENARIOS.map((s) => {
          const [I, tone] = LOOK[s.id as keyof typeof LOOK];
          return (
            <div className="panel solid" key={s.id} style={{ display: "flex", flexDirection: "column", marginBottom: 0 }}>
              <span className={`ico ${tone}`} style={{ marginBottom: 14 }}><I size={26} strokeWidth={1.6} aria-hidden /></span>
              <h2>{s.title}</h2>
              <p className="muted" style={{ flex: 1 }}>{s.what}</p>
              <button className="primary" onClick={() => onLoad(s)}>Load scenario</button>
            </div>
          );
        })}
      </div>
      <div style={{ height: 16 }} />
      <div className="panel">
        <h2>Active Remote Config values</h2>
        <p className="small muted">Fetched from Firebase Remote Config with in-code defaults as fallback.</p>
        <div className="grid2" style={{ marginTop: 8 }}>
          {rcKeys.map((k) => (
            <div key={k} className="small">
              <code>{k}</code>: <b>{String(rcValue(k))}</b>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
