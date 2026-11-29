import { useState } from "react";
import { DEVICE_TYPES, type DeviceType } from "@mendos/shared-core";
import { LedTapper, type LedReading } from "./LedTapper";
import { ImageRedactor } from "./ImageRedactor";
import { Wifi, WashingMachine, Monitor, Bike, Stethoscope } from "lucide-react";

const QUICK = [
  { d: "router", label: "Wi-Fi or internet", icon: Wifi, tone: "butter" },
  { d: "washer", label: "Washing machine", icon: WashingMachine, tone: "mist" },
  { d: "monitor", label: "Screen won't turn on", icon: Monitor, tone: "lime" },
  { d: "bike", label: "Bike brakes or gears", icon: Bike, tone: "blush" },
] as const;

export type SnapValues = {
  device: DeviceType;
  symptom: string;
  errorCode: string;
  led: LedReading;
  goal: string;
  photo?: { base64: string; mimeType: "image/jpeg" | "image/png"; bytes: number; sensitive: boolean; url: string };
};

const LABEL: Record<DeviceType, string> = {
  router: "Wi-Fi router", modem: "Modem", washer: "Washing machine", dishwasher: "Dishwasher",
  monitor: "Monitor", pc: "Computer", bike: "Bicycle", charger: "Charger / adapter", other: "Something else",
};

export async function readPhoto(file: File): Promise<SnapValues["photo"]> {
  if (file.type !== "image/jpeg" && file.type !== "image/png") throw new Error("Use a JPEG or PNG photo.");
  const buf = await file.arrayBuffer();
  let bin = "";
  new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
  // Label photos are sensitive by default: they often show Wi-Fi keys and serials.
  return { base64: btoa(bin), mimeType: file.type, bytes: buf.byteLength, sensitive: true, url: URL.createObjectURL(file) };
}

export function SnapForm({ initial, busy, onSubmit }: { initial?: Partial<SnapValues>; busy: boolean; onSubmit: (v: SnapValues) => void }) {
  const [v, setV] = useState<SnapValues>({ device: "router", symptom: "", errorCode: "", led: null, goal: "", ...initial });
  const [err, setErr] = useState("");
  const [redacting, setRedacting] = useState(false);
  const set = (p: Partial<SnapValues>) => setV((x) => ({ ...x, ...p }));

  return (
    <form
      className="panel"
      onSubmit={(e) => { e.preventDefault(); onSubmit(v); }}
      aria-label="Describe the problem"
    >
      <div className="tiles" role="group" aria-label="Common problems">
        {QUICK.map((q) => (
          <button type="button" key={q.d} className="tile" aria-pressed={v.device === q.d} onClick={() => set({ device: q.d })}>
            <span>{q.label}</span><span className={`ico ${q.tone}`}><q.icon size={26} strokeWidth={1.6} aria-hidden /></span>
          </button>
        ))}
      </div>
      <div className="grid2">
        <div>
          <label htmlFor="device">Device</label>
          <select id="device" value={v.device} onChange={(e) => set({ device: e.target.value as DeviceType })}>
            {DEVICE_TYPES.map((d) => <option key={d} value={d}>{LABEL[d]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="code">Error code on the display (optional)</label>
          <input id="code" type="text" value={v.errorCode} placeholder="e.g. E24, OE, F21" onChange={(e) => set({ errorCode: e.target.value })} />
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <label htmlFor="symptom">What is happening?</label>
        <textarea id="symptom" value={v.symptom} placeholder="e.g. No internet on any device. The internet light is blinking amber." onChange={(e) => set({ symptom: e.target.value })} />
      </div>
      <div style={{ marginTop: 12 }}>
        <label htmlFor="goal">What do you want to do? (optional)</label>
        <input id="goal" type="text" value={v.goal} placeholder="e.g. clean the drain filter" onChange={(e) => set({ goal: e.target.value })} />
      </div>
      <div style={{ marginTop: 12 }}>
        <label htmlFor="photo">Photo (optional, JPEG or PNG)</label>
        <input id="photo" type="file" accept="image/jpeg,image/png" capture="environment"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return set({ photo: undefined });
            try { set({ photo: await readPhoto(f) }); setErr(""); } catch (x) { setErr((x as Error).message); }
          }} />
        {err && <p role="alert" style={{ color: "var(--danger)" }}>{err}</p>}
        {v.photo && (
          <>
            <img className="photo-preview" src={v.photo.url} alt="Your photo of the device" />
            <label className="check">
              <input type="checkbox" checked={v.photo.sensitive} onChange={(e) => set({ photo: { ...v.photo!, sensitive: e.target.checked } })} />
              <span>This photo may show private details (Wi-Fi key, serial, MAC). Keep it on this device.</span>
            </label>
            {v.photo.sensitive && !redacting && (
              <button type="button" className="link" onClick={() => setRedacting(true)}>
                Paint over private details to allow cloud diagnosis
              </button>
            )}
            {redacting && (
              <ImageRedactor
                imageUrl={v.photo.url}
                onCancel={() => setRedacting(false)}
                onApply={(redacted) => {
                  set({ photo: { ...redacted, sensitive: false } });
                  setRedacting(false);
                }}
              />
            )}
          </>
        )}
      </div>
      {(v.device === "router" || v.device === "modem" || v.device === "monitor") && (
        <details style={{ marginTop: 12 }}>
          <summary><b>Blinking light? Tap the rhythm</b></summary>
          <div style={{ marginTop: 8 }}><LedTapper onChange={(led) => set({ led })} /></div>
        </details>
      )}
      <button className="primary big" style={{ marginTop: 16 }} disabled={busy || (!v.symptom.trim() && !v.errorCode.trim() && !v.photo)}>
        <Stethoscope size={20} aria-hidden />{busy ? "Diagnosing…" : "Diagnose"}
      </button>
    </form>
  );
}
