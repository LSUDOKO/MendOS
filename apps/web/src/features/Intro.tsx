import { useState } from "react";
import { ArrowRight, CloudOff, ShieldCheck, EyeOff, Wifi, Lock } from "lucide-react";
import { Mark } from "../ui/Logo";

const SLIDES = [
  {
    title: "Fix it even when the Wi-Fi is down",
    text: "MendOS runs on your device first. If your router is the broken thing, it still works.",
    art: <><div className="floaty" style={{ left: "8%", top: "12%" }}><span className="ico sm butter"><Wifi size={18} /></span>Router light blinking amber</div>
      <div className="floaty" style={{ right: "6%", top: "68%" }}><span className="ico sm lilac"><CloudOff size={18} /></span>No internet needed</div></>,
  },
  {
    title: "Safety is decided by rules, not by AI",
    text: "Mains power, gas, microwaves and capacitors are locked. You get a professional, not risky steps.",
    art: <><div className="floaty" style={{ left: "10%", top: "12%" }}><span className="ico sm blush"><Lock size={18} /></span>Opening a microwave: locked</div>
      <div className="floaty" style={{ right: "8%", top: "68%" }}><span className="ico sm lime"><ShieldCheck size={18} /></span>Unplug first. Confirmed</div></>,
  },
  {
    title: "You see what leaves your phone",
    text: "Wi-Fi keys, MACs and serials are masked, and a receipt shows exactly what is sent before any cloud call.",
    art: <><div className="floaty" style={{ left: "8%", top: "12%" }}><span className="ico sm mist"><EyeOff size={18} /></span>Wi-Fi key: [WIFI_KEY]</div>
      <div className="floaty" style={{ right: "10%", top: "68%" }}><span className="ico sm butter"><ShieldCheck size={18} /></span>Trust Receipt</div></>,
  },
];

/** First-run introduction. Shown once; "Skip" and Escape close it. */
export function Intro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const s = SLIDES[i]!;
  const last = i === SLIDES.length - 1;
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title" onKeyDown={(e) => e.key === "Escape" && onDone()}>
      <div className="aurora" aria-hidden><i /><i /><i /><i /></div>
      <div className="intro-card">
        <div className="intro-progress" aria-hidden>{SLIDES.map((_, k) => <span key={k} className={k <= i ? "on" : ""} />)}</div>
        <div className="intro-art" aria-hidden>
          <div style={{ display: "grid", placeItems: "center", width: 180, height: 180, borderRadius: 48, background: "rgb(255 255 255 / 0.6)", backdropFilter: "blur(20px)" }}>
            <Mark size={110} />
          </div>
          {s.art}
        </div>
        <h1 id="intro-title">{s.title}</h1>
        <p>{s.text}</p>
        <div className="intro-foot">
          <button className="link" onClick={onDone}>Skip</button>
          <span className="row" style={{ gap: 12 }}>
            <span>{last ? "Start" : "Next"}</span>
            <button className="next" autoFocus aria-label={last ? "Start using MendOS" : "Next"} onClick={() => (last ? onDone() : setI(i + 1))}>
              <ArrowRight size={26} />
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
