import { useEffect, useRef, useState } from "react";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { startVoiceCoach, type VoiceCoachHandle } from "../ai/cloudPipelines";

/** F14: Hands-free Gemini Live API voice coach grounded on the active repair step. */
export function VoiceCoach({ fb, stepText, faultLabel, symptomSummary }: {
  fb: Fb | null;
  stepText: string;
  faultLabel: string;
  symptomSummary: string;
}) {
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const handleRef = useRef<VoiceCoachHandle | null>(null);

  useEffect(() => {
    return () => {
      void handleRef.current?.stop().catch(() => undefined);
    };
  }, []);

  if (!rcValue("feature_live_voice")) return null;

  const toggle = async () => {
    if (active) {
      setBusy(true);
      try {
        await handleRef.current?.stop();
      } finally {
        handleRef.current = null;
        setActive(false);
        setBusy(false);
      }
      return;
    }
    if (!fb) return setErr("Firebase is not configured.");
    if (!navigator.onLine) return setErr("Voice coach needs internet. Use the offline read-aloud buttons instead.");
    setBusy(true);
    setErr("");
    try {
      handleRef.current = await startVoiceCoach(fb, { stepText, faultLabel, symptomSummary });
      setActive(true);
    } catch (e) {
      setErr((e as Error).message || "Could not start Live voice session.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", gap: 4 }}>
      <button type="button" className={active ? "primary" : undefined} disabled={busy} onClick={() => void toggle()}>
        {busy ? "Connecting…" : active ? "Stop voice coach ●" : "Ask voice coach (Live API)"}
      </button>
      {err && <span className="small" style={{ color: "var(--danger)" }}>{err}</span>}
    </div>
  );
}
