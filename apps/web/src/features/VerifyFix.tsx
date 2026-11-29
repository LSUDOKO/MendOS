import { useState } from "react";
import type { DeviceType, OnDeviceStatus } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { cloudPayload, diagnose, routeFor, type DiagnoseInput } from "../ai/run";
import { LedTapper, type LedReading } from "./LedTapper";
import { ImageRedactor } from "./ImageRedactor";
import { readPhoto, type SnapValues } from "./SnapForm";
import { useReceipt } from "../ui/useReceipt";
import { Badge } from "../ui/Badge";

/** F9: post-repair check from an "after" photo (same privacy path as the main form) or the LED rhythm. */
export function VerifyFix({ fb, category, faultLabel, onDevice, onComplete }: {
  fb: Fb | null;
  category: DeviceType;
  faultLabel: string;
  onDevice: OnDeviceStatus;
  onComplete: (fixed: boolean) => void;
}) {
  const [led, setLed] = useState<LedReading>(null);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<SnapValues["photo"]>();
  const [redacting, setRedacting] = useState(false);
  const [err, setErr] = useState("");
  const [verdict, setVerdict] = useState<{ text: string; source: "ON_DEVICE" | "IN_CLOUD" | "DETERMINISTIC" | "OFFLINE_PACK" } | null>(null);
  const [receipt, ask] = useReceipt();

  const check = async () => {
    if (!photo) return;
    const input: DiagnoseInput = {
      deviceHint: category,
      symptom: `Post-repair check after fixing ${faultLabel}. Does this device look healthy now?`,
      photo: { base64: photo.base64, mimeType: photo.mimeType, bytes: photo.bytes, sensitive: photo.sensitive },
      consentCloud: false,
      onDevice,
    };
    const route = routeFor(input);
    const mayUseCloud = route.pipeline === "hybrid" && route.mode !== "ONLY_ON_DEVICE";
    if (fb && mayUseCloud) {
      const { payload, findings } = cloudPayload(input);
      const ok = await ask({ payload, findings, localOnly: photo.sensitive ? [{ label: "After photo (marked private)", bytes: photo.bytes }] : [],
        attachments: payload.photo ? [{ label: "After photo", bytes: photo.bytes }] : [] });
      if (!ok) return setVerdict({ text: "Nothing was sent. Confirm the result yourself below.", source: "DETERMINISTIC" });
      input.consentCloud = true;
    }
    setBusy(true);
    try {
      const res = await diagnose(fb, input);
      if (res.kind === "card") {
        setVerdict({
          text: res.card.healthyPossible ? `Looks healthy: ${res.card.symptomSummary}` : `May still have an issue: ${res.card.symptomSummary}`,
          source: res.source,
        });
      } else {
        setVerdict({
          text: photo.sensitive
            ? "The photo is marked private and no on-device model is available, so it was not analysed. Paint over private details to allow a cloud check, or confirm yourself below."
            : `Could not verify with AI (${res.route.reason}). Confirm yourself below.`,
          source: res.route.pipeline === "offline_pack" ? "OFFLINE_PACK" : "DETERMINISTIC",
        });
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
          onChange={async (e) => {
            const f = e.target.files?.[0];
            setVerdict(null);
            if (!f) return setPhoto(undefined);
            try { setPhoto(await readPhoto(f)); setErr(""); } catch (x) { setErr((x as Error).message); }
          }} />
        {err && <p role="alert" style={{ color: "var(--danger)" }}>{err}</p>}
        {photo && (
          <>
            <img className="photo-preview" src={photo.url} alt="Your after photo" />
            <label className="check">
              <input type="checkbox" checked={photo.sensitive} onChange={(e) => setPhoto({ ...photo, sensitive: e.target.checked })} />
              <span>This photo may show private details (Wi-Fi key, serial, MAC). Keep it on this device.</span>
            </label>
            {photo.sensitive && !redacting && (
              <button type="button" className="link" onClick={() => setRedacting(true)}>Paint over private details to allow cloud check</button>
            )}
            {redacting && (
              <ImageRedactor imageUrl={photo.url} onCancel={() => setRedacting(false)}
                onApply={(r) => { setPhoto({ ...r, sensitive: false }); setRedacting(false); }} />
            )}
            <div><button type="button" disabled={busy} onClick={() => void check()}>{busy ? "Checking photo…" : "Check this photo"}</button></div>
          </>
        )}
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
      {receipt}
    </div>
  );
}
