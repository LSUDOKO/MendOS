import { useRef, useState } from "react";
import { classifyCadence, type CadenceResult } from "@mendos/shared-core";

const COLORS = ["green", "white", "blue", "amber", "red", "off"] as const;
const LABEL: Record<string, string> = {
  OFF: "Off",
  SOLID: "Solid",
  SLOW_BLINK: "Slow blink",
  FAST_BLINK: "Fast blink",
  DOUBLE_BLINK: "Double blink",
  IRREGULAR: "Irregular",
};

export type LedReading = { color: string; result: CadenceResult } | null;

/** F2: the user taps along with the LED for a few seconds; code classifies the rhythm. */
export function LedTapper({ onChange }: { onChange: (r: LedReading) => void }) {
  const taps = useRef<number[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const holdStart = useRef<number | null>(null);
  const [color, setColor] = useState<string>("amber");
  const [flash, setFlash] = useState(false);
  const [result, setResult] = useState<CadenceResult | null>(null);

  const finish = (heldMs = 0) => {
    const r = classifyCadence({ taps: taps.current, heldMs });
    setResult(r);
    onChange({ color, result: r });
    taps.current = [];
  };

  const tap = () => {
    taps.current.push(performance.now());
    setFlash(true);
    setTimeout(() => setFlash(false), 80);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => finish(), 1800); // stop 1.8 s after the last tap
  };

  return (
    <div>
      <label htmlFor="led-color">LED colour</label>
      <div className="row" role="radiogroup" aria-label="LED colour" id="led-color">
        {COLORS.map((c) => (
          <button type="button" key={c} role="radio" aria-checked={color === c} aria-current={color === c ? "page" : undefined} onClick={() => setColor(c)}>
            {c}
          </button>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 8 }}>
        Tap the pad (or press Space) each time the light flashes, for about 4 seconds. Hold for a solid light.
      </p>
      <button
        type="button"
        className={`tapper ${flash ? "flash" : ""}`}
        onPointerDown={() => { holdStart.current = performance.now(); }}
        onPointerUp={() => {
          const held = holdStart.current ? performance.now() - holdStart.current : 0;
          holdStart.current = null;
          if (held >= 1500) finish(held); else tap();
        }}
        onKeyDown={(e) => { if (e.key === " " && !e.repeat) { e.preventDefault(); tap(); } }}
        aria-label="Tap along with the LED"
      >
        Tap with the light
      </button>
      <div className="row" style={{ marginTop: 8 }}>
        <span aria-live="polite">
          {result ? <b>{color} · {LABEL[result.cadence]}{result.hz ? ` (~${result.hz} Hz)` : ""}</b> : <span className="muted">No reading yet</span>}
        </span>
        <button type="button" className="link" onClick={() => { finish(); }}>Light is off</button>
      </div>
    </div>
  );
}
