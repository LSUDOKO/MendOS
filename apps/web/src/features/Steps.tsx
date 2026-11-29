import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { isComplete, secondsLeft, start, status, transition, type FsmState, type Procedure, type DeviceType } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { speak } from "../ui/speak";
import { VoiceCoach } from "./VoiceCoach";

/** F8 + R5: guided steps on a guarded state machine, with read-aloud and big-button mode. */
export function Steps({ proc, confirmations, fb = null, symptomSummary = "", category = "other", onDone }: {
  proc: Procedure;
  category?: DeviceType;
  confirmations: string[];
  fb?: Fb | null;
  symptomSummary?: string;
  onDone: () => void;
}) {
  const [state, setState] = useState<FsmState>(() => start(proc, confirmations.length > 0));
  const [ticked, setTicked] = useState<boolean[]>(confirmations.map(() => false));
  const [msg, setMsg] = useState("");
  const [now, setNow] = useState(Date.now());
  const [big, setBig] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const apply = (t: Parameters<typeof transition>[2]) => {
    const r = transition(proc, state, t, Date.now());
    setState(r.state);
    setMsg(r.error ?? r.ask ?? "");
    if (isComplete(proc, r.state)) onDone();
  };

  const current = proc.steps.find((s) => status(proc, state, s, now) !== "done");

  if (!state.confirmationsAccepted) {
    return (
      <div className="panel">
        <h2>Before you start</h2>
        {confirmations.map((c, i) => (
          <label className="check" key={c}>
            <input type="checkbox" checked={ticked[i]} onChange={(e) => setTicked(ticked.map((x, j) => (j === i ? e.target.checked : x)))} />
            <span>{c}</span>
          </label>
        ))}
        <button className="primary" disabled={!ticked.every(Boolean)} onClick={() => apply({ type: "accept_confirmations" })}>
          I've done these — show the steps
        </button>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{proc.title}</h2>
        <div className="row">
          <VoiceCoach fb={fb} stepText={current?.text ?? proc.title} faultLabel={proc.title} symptomSummary={symptomSummary} category={category} />
          <button onClick={() => speak(proc.steps.map((s, i) => `Step ${i + 1}. ${s.text}`).join(" "))}>Read all aloud</button>
          <button aria-pressed={big} onClick={() => setBig(!big)}>{big ? "List view" : "Hands-busy mode"}</button>
        </div>
      </div>
      <p className="small muted">Difficulty {proc.difficulty}/5 · about {proc.minutes} min{proc.tools.length ? ` · Tools: ${proc.tools.join(", ")}` : ""}</p>
      {msg && <p className="notice" role="alert">{msg}</p>}

      {big && current ? (
        <BigStep proc={proc} state={state} stepId={current.id} now={now} apply={apply} />
      ) : (
        <ol className="steps">
          {proc.steps.map((s, i) => {
            const st = status(proc, state, s, now);
            return (
              <li key={s.id} className={st}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span><b>{i + 1}.</b> {s.text}</span>
                  <span className="row">
                    <button className="link" onClick={() => speak(s.text)} aria-label={`Read step ${i + 1} aloud`}><Volume2 size={18} /></button>
                    {st === "ready" && <button onClick={() => apply({ type: "complete", stepId: s.id })}>Done</button>}
                    {st === "waiting" && <span className="muted">wait {secondsLeft(state, s, now)} s</span>}
                  </span>
                </div>
                {st === "needs_verify" && <Verify text={s.expect ?? "the expected result"} onAnswer={(ok) => apply({ type: "verify_result", stepId: s.id, matches: ok, userOverride: ok })} />}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function Verify({ text, onAnswer }: { text: string; onAnswer: (ok: boolean) => void }) {
  return (
    <div className="notice">
      <p>Check now: <b>{text}</b>?</p>
      <div className="row">
        <button className="primary" onClick={() => onAnswer(true)}>Yes</button>
        <button onClick={() => onAnswer(false)}>Not yet</button>
      </div>
    </div>
  );
}

function BigStep({ proc, state, stepId, now, apply }: {
  proc: Procedure; state: FsmState; stepId: string; now: number; apply: (t: Parameters<typeof transition>[2]) => void;
}) {
  const s = proc.steps.find((x) => x.id === stepId)!;
  const st = status(proc, state, s, now);
  const idx = proc.steps.indexOf(s);
  useEffect(() => { speak(s.text); }, [s.text]);
  return (
    <div>
      <p className="muted">Step {idx + 1} of {proc.steps.length}</p>
      <p style={{ fontSize: "1.4em" }}>{s.text}</p>
      {st === "needs_verify" ? (
        <Verify text={s.expect ?? "the expected result"} onAnswer={(ok) => apply({ type: "verify_result", stepId: s.id, matches: ok, userOverride: ok })} />
      ) : (
        <button className="primary big" disabled={st !== "ready"} onClick={() => apply({ type: "complete", stepId: s.id })}>
          {st === "waiting" ? `Wait ${secondsLeft(state, s, now)} s` : "Next step"}
        </button>
      )}
    </div>
  );
}
