import { safetyInput } from "./safetyInput";
import { useMemo, useState } from "react";
import {
  evaluate,
  lookupErrorCode,
  nextStep,
  nextNetworkStep,
  type DiagnosisCard,
  type FaultModel,
  type Observation,
  type OnDeviceStatus,
  type RepairPack,
  type SafetyDecision,
} from "@mendos/shared-core";
import type { DiagnoseResult } from "../ai/run";
import { rcValue, type Fb } from "../firebase/init";
import { Badge } from "../ui/Badge";
import { speak } from "../ui/speak";
import { Steps } from "./Steps";
import type { SnapValues } from "./SnapForm";
import { Finder } from "./Finder";
import { CanDoAdvisor } from "./CanDoAdvisor";
import { VerifyFix } from "./VerifyFix";
import { OctagonAlert, Volume2 } from "lucide-react";

/** Blend the model's hypotheses into the pack priors as soft evidence (never as a decision). */
function withModelPrior(model: FaultModel, card: DiagnosisCard | null): FaultModel {
  if (!card) return model;
  const p = new Map(card.hypotheses.map((h) => [h.faultId, h.probability]));
  return { ...model, faults: model.faults.map((f) => ({ ...f, prior: f.prior * (0.5 + (p.get(f.id) ?? 0)) })) };
}

export function Diagnosis({ fb = null, nano = "unavailable", values, result, pack, onLogged }: {
  fb?: Fb | null;
  nano?: OnDeviceStatus;
  values: SnapValues;
  result: DiagnoseResult;
  pack: RepairPack | undefined;
  onLogged: (outcome: { faultId: string; fixed: boolean; card: DiagnosisCard | null }) => void;
}) {
  const card = result.kind === "card" ? result.card : null;
  const [obs, setObs] = useState<Observation[]>([]);
  const [stepsDone, setStepsDone] = useState(false);
  const [loggedOutcome, setLoggedOutcome] = useState<"fixed" | "not_fixed" | null>(null);

  const safety: SafetyDecision = useMemo(() => {
    let extra: string[] = [];
    try { extra = JSON.parse(rcValue("hazard_locked_classes")); } catch { /* keep code minimum */ }
    return evaluate(safetyInput(values, card, extra));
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
        {pack && pack.reviewStatus !== "hand_checked" && (
          <p className="notice small">Repair pack: {pack.title}. {pack.disclaimer} {pack.sources.length ? `${pack.sources.length} sources.` : "No sources."}</p>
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
        <>
          <div className="panel lock" role="alert">
            <span className="ico blush" style={{ marginBottom: 12 }}><OctagonAlert size={28} color="#d1281e" aria-hidden /></span>
            <h2>Stop — call a qualified professional</h2>
            <p>{safety.reason}</p>
            {safety.emergency ? <p className="notice"><b>{safety.emergency}</b></p> : null}
            <p className="small muted">MendOS does not show DIY steps for this. Locked by rule ({safety.hazardClass}); sources: {safety.sources.join(", ")}.</p>
          </div>
          <Finder fb={fb} kind="pro" defaultQuery={`${values.device} licensed technician repair or e-waste recycling (${safety.hazardClass})`} />
        </>
      ) : !pack ? (
        <div className="panel">
          <p>No repair pack for this device yet. You can compile an offline pack for your exact model in the History &amp; Vault tab, or find a repair café below.</p>
          <Finder fb={fb} kind="repair_cafe" defaultQuery={`${values.device} repair cafe or parts`} />
        </div>
      ) : state?.status === "ask" ? (
        <div className="panel">
          <h2>Next check</h2>
          {"phase" in state && typeof state.phase === "string" ? <p className="small muted">Checking layer: {state.phase}</p> : null}
          <p style={{ fontSize: "1.15em" }}>{state.next.check.question} <button className="link" onClick={() => speak(state.next.check.question)} aria-label="Read aloud"><Volume2 size={18} /></button></p>
          <p className="small muted">Chosen because it narrows the causes most for its effort (~{state.next.check.effortSec} s).</p>
          <div className="answers">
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
          fb={fb}
          nano={nano}
          pack={pack}
          faultId={state.status === "commit" ? state.faultId : Object.entries(state.posterior).sort((a, b) => b[1] - a[1])[0]![0]}
          sure={state.status === "commit"}
          confirmations={safety.confirmations}
          symptomSummary={card?.symptomSummary ?? values.symptom}
          stepsDone={stepsDone}
          loggedOutcome={loggedOutcome}
          onStepsDone={() => setStepsDone(true)}
          onVerified={(fid, ok) => {
            setLoggedOutcome(ok ? "fixed" : "not_fixed");
            onLogged({ faultId: fid, fixed: ok, card });
          }}
        />
      ) : null}
    </>
  );
}

function Committed({ fb, nano, pack, faultId, sure, confirmations, symptomSummary, stepsDone, loggedOutcome, onStepsDone, onVerified }: {
  fb: Fb | null;
  nano: OnDeviceStatus;
  pack: RepairPack;
  faultId: string;
  sure: boolean;
  confirmations: string[];
  symptomSummary: string;
  stepsDone: boolean;
  loggedOutcome: "fixed" | "not_fixed" | null;
  onStepsDone: () => void;
  onVerified: (f: string, fixed: boolean) => void;
}) {
  const fault = pack.faultModel.faults.find((f) => f.id === faultId)!;
  const proc = pack.procedures.find((p) => p.faultId === faultId);
  return (
    <>
      <div className="panel">
        <p className="muted" style={{ margin: 0 }}>{sure ? "Most likely:" : "Best guess (not certain):"}</p>
        <h2 className="serif" style={{ fontSize: "2.1em" }}>{fault.label}</h2>
        {fault.healthy && <p>Your {pack.device.category} looks normal. The problem is probably elsewhere.</p>}
        {!sure && <p className="notice">MendOS could not narrow this down with confidence. If the steps below don't help, a repair café or technician can.</p>}
      </div>

      {proc && (
        <CanDoAdvisor
          category={pack.device.category}
          difficulty={proc.difficulty}
          minutes={proc.minutes}
          tools={proc.tools}
          locked={false}
          replacementPriceUsd={pack.replacementPriceUsd}
        />
      )}

      {loggedOutcome === "fixed" ? (
        <div className="panel"><h2>Fixed ✓</h2><p>Logged to your repair history.</p></div>
      ) : loggedOutcome === "not_fixed" ? (
        <>
          <div className="panel">
            <h2>Logged as not fixed yet</h2>
            <p className="muted">Try a nearby repair café or parts store below.</p>
          </div>
          <Finder fb={fb} kind="repair_cafe" defaultQuery={`${pack.device.category} ${fault.label} repair cafe`} />
        </>
      ) : stepsDone ? (
        <VerifyFix
          fb={fb}
          category={pack.device.category}
          faultLabel={fault.label}
          onDevice={nano}
          onComplete={(ok) => onVerified(faultId, ok)}
        />
      ) : proc ? (
        <>
          <Steps proc={proc} confirmations={confirmations} fb={fb} symptomSummary={symptomSummary} category={pack.device.category} onDone={onStepsDone} />
          <Finder fb={fb} kind="parts" defaultQuery={`${pack.device.category} ${fault.label} replacement part or repair cafe`} />
        </>
      ) : (
        <>
          <div className="panel"><p>This needs a professional repair.</p></div>
          <Finder fb={fb} kind="pro" defaultQuery={`${pack.device.category} ${fault.label} service center`} />
        </>
      )}
    </>
  );
}
