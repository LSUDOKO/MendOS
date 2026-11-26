import type { SnapValues } from "./SnapForm";

export type Scenario = { id: string; title: string; what: string; values: Partial<SnapValues> };

// F12: preloaded scenarios. Photos are not bundled yet; add your own photo in the form.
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
  return (
    <main>
      <div className="panel">
        <h1>Try a scenario</h1>
        <p>Each scenario fills the form; nothing is pre-recorded. To see on-device Gemini Nano, use Chrome desktop with the Prompt API flag enabled (see README). Without it, the cloud path or the offline pack runs, and the ledger says which.</p>
      </div>
      {SCENARIOS.map((s) => (
        <div className="panel" key={s.id}>
          <h2>{s.title}</h2>
          <p className="muted">{s.what}</p>
          <button className="primary" onClick={() => onLoad(s)}>Load scenario</button>
        </div>
      ))}
    </main>
  );
}
