import { useState } from "react";
import type { DeviceType, OnDeviceStatus } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { diagnose } from "../ai/run";
import { LedTapper, type LedReading } from "./LedTapper";
import { Badge } from "../ui/Badge";

/** F9: Post-repair verification using an "after" photo or LED cadence check. */
export function VerifyFix({ fb, category, faultLabel, onDevice, onComplete }: {
  fb: Fb | null;
  category: DeviceType;
  faultLabel: string;
  onDevice: OnDeviceStatus;
  onComplete: (fixed: boolean) => void;
}) {
  const [led, setLed] = useState<LedReading>(null);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<{ text: string; source: "ON_DEVICE" | "IN_CLOUD" | "DETERMINISTIC" } | null>(null);

  const checkPhoto = async (file: File) => {
    if (file.type !== "image/jpeg" && file.type !== "image/png") return;
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      let bin = "";
      new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
      const res = await diagnose(fb, {
        deviceHint: category,
        symptom: `Post-repair check after fixing ${faultLabel}. Does this device look healthy now?`,
        photo: { base64: btoa(bin), mimeType: file.type, bytes: buf.byteLength, sensitive: false },
        consentCloud: true,
        onDevice,
      });
      if (res.kind === "card") {
        setVerdict({
          text: res.card.healthyPossible
            ? `Looks healthy: ${res.card.symptomSummary}`
            : `May still have an issue: ${res.card.symptomSummary}`,
          source: res.source,
        });
      } else {
        setVerdict({ text: "Could not verify with AI; confirm manually below.", source: "DETERMINISTIC" });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <h2>Verify the fix (optional)</h2>
      <p className="small muted">Check an "after" photo or tap the LED rhythm to confirm the device is healthy before logging.</p>
      <div style={{ marginTop: 8 }}>
        <label htmlFor="after-photo">After photo (JPEG/PNG)</label>
        <input id="after-photo" type="file" accept="image/jpeg,image/png" disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void checkPhoto(f); }} />
      </div>
      {(category === "router" || category === "modem" || category === "monitor") && (
        <details style={{ marginTop: 10 }}>
          <summary><b>Check LED rhythm after fix</b></summary>
          <div style={{ marginTop: 8 }}><LedTapper onChange={setLed} /></div>
          {led && (
            <p className="small" style={{ marginTop: 6 }}>
              Detected: <b>{led.color} {led.result.cadence.replace("_", " ")}</b>
              {led.result.cadence === "SOLID" && led.color === "green" ? " — looks healthy!" : ""}
            </p>
          )}
        </details>
      )}
      {busy && <p className="small muted">Checking photo…</p>}
      {verdict && (
        <div className="notice" style={{ marginTop: 10 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span>{verdict.text}</span>
            <Badge source={verdict.source} />
          </div>
        </div>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="primary" onClick={() => onComplete(true)}>Yes, it's fixed ✓</button>
        <button type="button" onClick={() => onComplete(false)}>Still broken</button>
      </div>
    </div>
  );
}
