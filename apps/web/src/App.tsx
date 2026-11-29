import { useCallback, useEffect, useState } from "react";
import { buildTrustReceipt, packFor, STARTER_PACKS, type OnDeviceStatus, type TrustReceipt as Receipt } from "@mendos/shared-core";
import { ensureSignedIn, initFirebase, refreshRemoteConfig } from "./firebase/init";
import { loadCustomPacks } from "./data/assets";
import { onDeviceStatus } from "./ai/hybrid";
import { cloudPayload, diagnose, routeFor, type DiagnoseInput, type DiagnoseResult } from "./ai/run";
import { CapabilityBanner } from "./features/CapabilityBanner";
import { SnapForm, type SnapValues } from "./features/SnapForm";
import { TrustReceipt } from "./features/TrustReceipt";
import { Diagnosis } from "./features/Diagnosis";
import { LedgerDrawer } from "./features/LedgerDrawer";
import { Judges, type Scenario } from "./features/Judges";
import { Vault } from "./features/Vault";
import { logRepair } from "./data/repairs";
import { Intro } from "./features/Intro";
import { Mark, Wordmark } from "./ui/Logo";
import { Wrench, Sparkles, Archive, ListTree, Type } from "lucide-react";

const fb = initFirebase();

function useHash() {
  const [h, setH] = useState(location.hash || "#/");
  useEffect(() => {
    const f = () => setH(location.hash || "#/");
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return h;
}

export default function App() {
  const hash = useHash();
  const [nano, setNano] = useState<OnDeviceStatus>("unavailable");
  const [values, setValues] = useState<SnapValues | null>(null);
  const [result, setResult] = useState<DiagnoseResult | null>(null);
  const [pending, setPending] = useState<{ input: DiagnoseInput; receipt: Receipt } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const [large, setLarge] = useState(() => localStorage.getItem("mendos.large") === "1");
  const [seed, setSeed] = useState<Partial<SnapValues> | undefined>();
  const [formKey, setFormKey] = useState(0);
  const [uid, setUid] = useState<string | null>(null);
  const [intro, setIntro] = useState(() => localStorage.getItem("mendos.intro") !== "1");
  const closeIntro = () => { localStorage.setItem("mendos.intro", "1"); setIntro(false); };

  const checkNano = useCallback(() => void onDeviceStatus().then(setNano), []);
  useEffect(() => {
    checkNano();
    if (fb) {
      void refreshRemoteConfig(fb);
      void ensureSignedIn(fb).then((u) => setUid(u.uid)).catch(() => undefined); // offline first run: continue without auth
    }
  }, [checkNano]);
  useEffect(() => {
    document.documentElement.classList.toggle("large-text", large);
    localStorage.setItem("mendos.large", large ? "1" : "0");
  }, [large]);

  const run = async (input: DiagnoseInput) => {
    setBusy(true);
    try { setResult(await diagnose(fb, input)); } finally { setBusy(false); }
  };

  const submit = (v: SnapValues) => {
    setValues(v);
    setResult(null);
    const pack = packFor(v.device, [...loadCustomPacks(), ...STARTER_PACKS]);
    const input: DiagnoseInput = {
      symptom: v.symptom,
      deviceHint: v.device,
      cadence: v.led ? `${v.led.color} ${v.led.result.cadence}` : undefined,
      errorCode: v.errorCode || undefined,
      allowedFaults: pack?.faultModel.faults.map((f) => f.id),
      photo: v.photo && { base64: v.photo.base64, mimeType: v.photo.mimeType, bytes: v.photo.bytes, sensitive: v.photo.sensitive },
      consentCloud: false,
      onDevice: nano,
    };
    const route = routeFor(input);
    const mayUseCloud = route.pipeline === "hybrid" && route.mode !== "ONLY_ON_DEVICE" && (nano !== "available" || route.mode !== "PREFER_ON_DEVICE");
    if (fb && mayUseCloud) {
      const { payload, findings } = cloudPayload(input);
      const local = [
        ...(v.photo?.sensitive ? [{ label: "Original photo (marked private)", bytes: v.photo.bytes }] : []),
      ];
      setPending({ input: { ...input, consentCloud: true }, receipt: buildTrustReceipt({ payload, findings, localOnlyItems: local,
        attachments: payload.photo && v.photo ? [{ label: "Photo", bytes: v.photo.bytes }] : [] }) });
      return;
    }
    void run(input);
  };

  const loadScenario = (s: Scenario) => {
    setSeed(s.values);
    setFormKey((k) => k + 1);
    setResult(null);
    location.hash = "#/";
  };

  const go = (h: string) => (location.hash = h);
  return (
    <div className="app">
      <div className="aurora" aria-hidden><i /><i /><i /><i /></div>
      {intro && <Intro onDone={closeIntro} />}
      <nav className="rail" aria-label="Main">
        <Mark size={40} />
        <button className="navbtn hot" aria-current={hash === "#/" ? "page" : undefined} onClick={() => go("#/")} title="Repair" aria-label="Repair">
          <Wrench size={22} aria-hidden /><span>Repair</span>
        </button>
        <button className="navbtn" aria-current={hash === "#/judges" ? "page" : undefined} onClick={() => go("#/judges")} title="Try a scenario" aria-label="Try a scenario">
          <Sparkles size={22} aria-hidden /><span>Scenarios</span>
        </button>
        <button className="navbtn" aria-current={hash === "#/history" ? "page" : undefined} onClick={() => go("#/history")} title="History" aria-label="History">
          <Archive size={22} aria-hidden /><span>History</span>
        </button>
        <div className="spacer" />
        <button className="navbtn" onClick={() => setShowLedger(true)} title="How answers were made" aria-label="Routing Ledger">
          <ListTree size={22} aria-hidden /><span>Ledger</span>
        </button>
        <button className="navbtn" aria-pressed={large} onClick={() => setLarge(!large)} title="Large text" aria-label="Large text">
          <Type size={22} aria-hidden /><span>Text</span>
        </button>
      </nav>
    <div className="shell">
      <header className="topbar"><Wordmark /></header>
      <CapabilityBanner fb={fb} nano={nano} onNanoChange={checkNano} />

      {hash === "#/judges" ? (
        <Judges onLoad={loadScenario} />
      ) : hash === "#/history" ? (
        <Vault fb={fb} uid={uid} />
      ) : (
        <main>
          <div className="greet">
            <h1>What needs fixing?</h1>
            <p className="sub">MendOS works on your device, even when the Wi-Fi is the broken thing.</p>
          </div>
          <SnapForm key={formKey} initial={seed} busy={busy} onSubmit={submit} />
          {values && result && (
            <Diagnosis key={JSON.stringify(result).length + values.symptom} fb={fb} nano={nano} values={values} result={result} pack={packFor(values.device, [...loadCustomPacks(), ...STARTER_PACKS])} onLogged={(o) => {
              const pack = packFor(values.device, [...loadCustomPacks(), ...STARTER_PACKS]);
              void logRepair(fb, {
                category: values.device,
                faultId: o.faultId,
                faultLabel: pack?.faultModel.faults.find((f) => f.id === o.faultId)?.label ?? o.faultId,
                symptomSummary: values.symptom,
                outcome: o.fixed ? "fixed" : "not_fixed",
                replacementPriceUsd: pack?.replacementPriceUsd,
              });
            }} />
          )}
        </main>
      )}

      <p className="small muted" style={{ marginTop: 24 }}>
        MendOS gives general guidance for low-risk repairs. It is not a substitute for a qualified technician. Unplug devices before opening anything. Never open power supplies, microwaves or TVs.
      </p>

      {pending && (
        <TrustReceipt
          receipt={pending.receipt}
          onCancel={() => { const i = pending.input; setPending(null); void run({ ...i, consentCloud: false, noCloud: true }); }}
          onSend={() => { const i = pending.input; setPending(null); void run(i); }}
        />
      )}
      <button className="glass fab" onClick={() => setShowLedger(true)}><ListTree size={18} aria-hidden />How answers were made</button>
      {showLedger && <LedgerDrawer onClose={() => setShowLedger(false)} />}
    </div>
    </div>
  );
}
