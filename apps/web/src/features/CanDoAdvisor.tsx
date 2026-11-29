import { useMemo } from "react";
import { adviseRepairOrReplace, computeCanDo, type DeviceType } from "@mendos/shared-core";

/** R8 (Can-Do meter) + R9 (Repair-or-Replace advisor) in plain language. */
export function CanDoAdvisor({ category, difficulty, minutes, tools, locked, replacementPriceUsd }: {
  category: DeviceType;
  difficulty: number;
  minutes: number;
  tools: string[];
  locked: boolean;
  replacementPriceUsd?: [number, number];
}) {
  const canDo = useMemo(
    () => computeCanDo({ difficulty, minutes, toolsRequired: tools.length, locked }),
    [difficulty, minutes, tools.length, locked],
  );
  const advisor = useMemo(
    () => adviseRepairOrReplace({ category, minutes, locked, replacementPriceUsd }),
    [category, minutes, locked, replacementPriceUsd],
  );

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h3>Can-Do meter</h3>
        <span className="badge" style={{ background: canDo.score >= 75 ? "var(--lime)" : canDo.score >= 50 ? "var(--butter)" : "var(--blush)" }}>
          {canDo.score}/100 · {canDo.level.replace("_", " ")}
        </span>
      </div>
      <div className="bar" style={{ margin: "8px 0" }} aria-label={`Can-Do score ${canDo.score} out of 100`}>
        <span style={{ width: `${canDo.score}%` }} />
      </div>
      <p className="small muted">{canDo.summary}</p>
      {tools.length > 0 && <p className="small">Tools needed: <b>{tools.join(", ")}</b></p>}

      <details style={{ marginTop: 12 }}>
        <summary><b>Repair vs. replace comparison (~{advisor.eWasteKg} kg e-waste avoided if repaired)</b></summary>
        <div className="grid2" style={{ marginTop: 10 }}>
          {advisor.options.map((opt) => (
            <div key={opt.id} className="notice" style={{ opacity: opt.available ? 1 : 0.55 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <b>{opt.label}</b>
                {advisor.recommended === opt.id && <span className="small" style={{ color: "var(--accent)", fontWeight: 700 }}>Recommended</span>}
              </div>
              <p className="small" style={{ margin: "4px 0" }}>
                Est. cost: ${opt.costUsd[0]}–${opt.costUsd[1]} · {opt.timeNote}
              </p>
              <p className="small muted" style={{ margin: 0 }}>{opt.note}</p>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
