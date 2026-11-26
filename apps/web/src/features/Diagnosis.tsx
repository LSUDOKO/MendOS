import { useMemo, useState } from "react";
import {
  evaluate,
  lookupErrorCode,
  nextStep,
  nextNetworkStep,
  type DiagnosisCard,
  type FaultModel,
  type Observation,
  type RepairPack,
  type SafetyDecision,
} from "@mendos/shared-core";
import type { DiagnoseResult } from "../ai/run";
import { rcValue } from "../firebase/init";
import { Badge } from "../ui/Badge";
import { speak } from "../ui/speak";
import { Steps } from "./Steps";
import type { SnapValues } from "./SnapForm";


/** Blend the model's hypotheses into the pack priors as soft evidence (never as a decision). */
function withModelPrior(model: FaultModel, card: DiagnosisCard | null): FaultModel {
  if (!card) return model;
  const p = new Map(card.hypotheses.map((h) => [h.faultId, h.probability]));
  return { ...model, faults: model.faults.map((f) => ({ ...f, prior: f.prior * (0.5 + (p.get(f.id) ?? 0)) })) };
}

export function Diagnosis({ values, result, pack, onLogged }: {
  values: SnapValues;
  result: DiagnoseResult;
  pack: RepairPack | undefined;
  onLogged: (outcome: { faultId: string; fixed: boolean; card: DiagnosisCard | null }) => void;
}) {
  const card = result.kind === "card" ? result.card : null;
  const [obs, setObs] = useState<Observation[]>([]);
  const [fixed, setFixed] = useState(false);

  const safety: SafetyDecision = useMemo(() => {
    let extra: string[] = [];
    try { extra = JSON.parse(rcValue("hazard_locked_classes")); } catch { /* keep code minimum */ }
    return evaluate({
      intent: { category: values.device, goal: values.goal, action: values.goal },
      texts: [values.symptom, values.goal, card?.symptomSummary ?? "", card?.component ?? ""],
      modelProposal: card?.hazardProposal,
      extraLocked: extra,
    });
  }, [values, card]);

  const model = useMemo(() => (pack ? withModelPrior(pack.faultModel, card) : null), [pack, card]);
  const threshold = rcValue("commit_threshold");
  const state = model
    ? pack!.device.category === "router" ? nextNetworkStep(model, obs, threshold) : nextStep(model, obs, threshold)
    : null;
  const code = pack && values.errorCode ? lookupErrorCode(pack, values.errorCode) : undefined;
  const label = (id: string) => pack?.faultModel.faults.find((f) => f.id === id)?.label ?? id;

  return (
    <>
      <div className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>{card ? card.symptomSummary : "Diagnosis from the offline repair pack"}</h2>
          <Badge source={result.kind === "card" ? result.source : result.route.pipeline === "offline_pack" ? "OFFLINE_PACK" : "DETERMINISTIC"} />
        </div>
        <p className="small muted">{result.route.reason}{result.kind === "fallback" && result.why ? ` — ${result.why}` : ""}</p>
        {result.kind === "card" && result.uncertainty && (
          <p className="small">On-device samples agreed {Math.round((1 - result.uncertainty.score) * 100)}% (uncertainty {result.uncertainty.score}).</p>
        )}
        {code && <p className="notice">Error <b>{code.code}</b>: {code.meaning}</p>}
        {card && (
          <>
            <h3>What the model sees</h3>
            {card.hypotheses.map((h) => (
              <div className="hyp" key={h.faultId}>
                <span>{label(h.faultId)}</span>
                <div className="bar" aria-label={`${Math.round(h.probability * 100)}%`}><span style={{ width: `${h.probability * 100}%` }} /></div>
              </div>
            ))}
            {card.missingInfo.length > 0 && <p className="small muted">Would help to know: {card.missingInfo.join("; ")}</p>}
          </>
        )}
      </div>

      {safety.locked ? (
        <div className="panel lock" role="alert">
          <h2>Stop — call a qualified professional</h2>
          <p>{safety.reason}</p>
          {safety.emergency ? <p className="notice"><b>{safety.emergency}</b></p> : null}
          <p className="small muted">MendOS does not show DIY steps for this. Locked by rule ({safety.hazardClass}); sources: {safety.sources.join(", ")}.</p>
        </div>
      ) : !pack ? (
        <div className="panel"><p>No repair pack for this device yet. Describe it to a repair café or professional with the details above.</p></div>
      ) : state?.status === "ask" ? (
        <div className="panel">
          <h2>Next check</h2>
          {"phase" in state && typeof state.phase === "string" ? <p className="small muted">Checking layer: {state.phase}</p> : null}
          <p style={{ fontSize: "1.15em" }}>{state.next.check.question} <button className="link" onClick={() => speak(state.next.check.question)} aria-label="Read aloud">🔊</button></p>
          <p className="small muted">Chosen because it narrows the causes most for its effort (~{state.next.check.effortSec} s).</p>
          <div className="row">
            {state.next.check.results.map((r) => (
              <button key={r} onClick={() => setObs([...obs, { checkId: state.next.check.id, result: r }])}>{r.replaceAll("_", " ")}</button>
            ))}
          </div>
          <h3 style={{ marginTop: 12 }}>Still possible</h3>
          {state.remaining.map((r) => (
            <div className="hyp" key={r.faultId}>
              <span>{label(r.faultId)}</span>
              <div className="bar"><span style={{ width: `${r.probability * 100}%` }} /></div>
            </div>
          ))}
          {obs.length > 0 && <button className="link" onClick={() => setObs(obs.slice(0, -1))}>Undo last answer</button>}
        </div>
      ) : state ? (
        <Committed
          pack={pack}
          faultId={state.status === "commit" ? state.faultId : Object.entries(state.posterior).sort((a, b) => b[1] - a[1])[0]![0]}
          sure={state.status === "commit"}
          confirmations={safety.confirmations}
          fixed={fixed}
          onFixed={(fid) => { setFixed(true); onLogged({ faultId: fid, fixed: true, card }); }}
        />
      ) : null}
    </>
  );
}

function Committed({ pack, faultId, sure, confirmations, fixed, onFixed }: {
  pack: RepairPack; faultId: string; sure: boolean; confirmations: string[]; fixed: boolean; onFixed: (f: string) => void;
}) {
  const fault = pack.faultModel.faults.find((f) => f.id === faultId)!;
  const proc = pack.procedures.find((p) => p.faultId === faultId);
  return (
    <>
      <div className="panel">
        <h2>{sure ? "Most likely:" : "Best guess (not certain):"} {fault.label}</h2>
        {fault.healthy && <p>Your {pack.device.category} looks normal. The problem is probably elsewhere.</p>}
        {!sure && <p className="notice">MendOS could not narrow this down with confidence. If the steps below don't help, a repair café or technician can.</p>}
      </div>
      {fixed ? (
        <div className="panel"><h2>Fixed ✓</h2><p>Logged to your repair history.</p></div>
      ) : proc ? (
        <Steps proc={proc} confirmations={confirmations} onDone={() => onFixed(faultId)} />
      ) : (
        <div className="panel"><p>This needs a professional repair.</p></div>
      )}
    </>
  );
}
