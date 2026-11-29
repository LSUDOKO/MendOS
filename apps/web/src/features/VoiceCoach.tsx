import { useEffect, useRef, useState } from "react";
import type { DeviceType } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { askCoach, coachPayload, friendlyError, startVoiceCoach, type VoiceCoachHandle } from "../ai/cloudPipelines";
import { speak } from "../ui/speak";
import { useReceipt } from "../ui/useReceipt";
import { Badge } from "../ui/Badge";

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };

function recognizer(): Rec | null {
  const C = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec });
  const Ctor = C.SpeechRecognition ?? C.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/**
 * F14 hands-free voice coach. Gemini Live API when enabled in Remote Config; otherwise (and by default, see
 * firebase-js-sdk#10018) a turn-by-turn loop: browser speech recognition → Firebase AI Logic hybrid model → spoken answer.
 */
export function VoiceCoach({ fb, stepText, faultLabel, symptomSummary, category }: {
  fb: Fb | null; stepText: string; faultLabel: string; symptomSummary: string; category: DeviceType;
}) {
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [heard, setHeard] = useState("");
  const [answer, setAnswer] = useState<{ text: string; source: "ON_DEVICE" | "IN_CLOUD" | "DETERMINISTIC" } | null>(null);
  const liveRef = useRef<VoiceCoachHandle | null>(null);
  const recRef = useRef<Rec | null>(null);
  const on = useRef(false);
  const ctx = useRef({ stepText, faultLabel, symptomSummary, category });
  ctx.current = { stepText, faultLabel, symptomSummary, category };
  const [receipt, ask] = useReceipt();

  const stop = () => {
    on.current = false;
    recRef.current?.abort();
    recRef.current = null;
    speechSynthesis?.cancel();
    void liveRef.current?.stop().catch(() => undefined);
    liveRef.current = null;
    setActive(false);
  };
  useEffect(() => stop, []);

  const listen = () => {
    if (!on.current || !fb) return;
    const r = recognizer();
    if (!r) { setErr("This browser has no speech recognition. Use the read-aloud buttons."); return stop(); }
    recRef.current = r;
    r.lang = "en-US"; r.interimResults = false; r.continuous = false;
    let got = false;
    r.onresult = (e) => {
      got = true;
      const q = e.results[0]?.[0]?.transcript?.trim() ?? "";
      if (!q) return listen();
      setHeard(q);
      if (/^(stop|stop coach|goodbye)\b/i.test(q)) return stop();
      setBusy(true);
      askCoach(fb, ctx.current, q)
        .then((a) => { setAnswer(a); speak(a.text, () => listen()); })
        .catch((x) => { setErr(friendlyError(x)); stop(); })
        .finally(() => setBusy(false));
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      setErr(e.error === "not-allowed" ? "Microphone permission denied." : `Speech recognition error: ${e.error}`);
      stop();
    };
    r.onend = () => { if (on.current && !got) listen(); };
    r.start();
  };

  const start = async () => {
    if (!fb) return setErr("Firebase is not configured.");
    if (!navigator.onLine) return setErr("Voice coach needs internet for speech recognition. Use the read-aloud buttons instead.");
    const { value, findings } = coachPayload(ctx.current);
    const ok = await ask({
      payload: value, findings,
      destination: "Your browser's speech recognition service, then Gemini via Firebase AI Logic (on-device when available)",
    });
    if (!ok) return;
    setErr(""); setAnswer(null); setHeard("");
    if (rcValue("feature_live_voice")) {
      setBusy(true);
      try {
        liveRef.current = await startVoiceCoach(fb, ctx.current);
        setActive(true);
        return;
      } catch {
        setErr("Live API session could not start (App Check over WebSocket, firebase-js-sdk#10018). Using turn-by-turn voice instead.");
      } finally {
        setBusy(false);
      }
    }
    on.current = true;
    setActive(true);
    speak("Voice coach on. Ask your question now. Say stop to end.", () => listen());
  };

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", gap: 4, maxWidth: 520 }}>
      <button type="button" className={active ? "primary" : undefined} onClick={() => (active ? stop() : void start())}>
        {active ? (busy ? "Thinking…" : "Stop voice coach ●") : "Ask voice coach"}
      </button>
      {active && !liveRef.current && <><div className="ring" aria-hidden /><span className="small muted" style={{ textAlign: "center" }} aria-live="polite">{busy ? "Thinking…" : "Listening…"}</span></>}
      {heard && <span className="small">You: “{heard}”</span>}
      {answer && (
        <span className="small" aria-live="polite">
          Coach: {answer.text} <Badge source={answer.source} />
        </span>
      )}
      {err && <span className="small" role="alert" style={{ color: "var(--danger)" }}>{err}</span>}
      {receipt}
    </div>
  );
}
