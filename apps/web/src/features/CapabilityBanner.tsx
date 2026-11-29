import { useEffect, useState } from "react";
import { getToken } from "firebase/app-check";
import type { OnDeviceStatus } from "@mendos/shared-core";
import { firebaseConfigured } from "../firebase/config";
import { rcValue, type Fb } from "../firebase/init";
import { startDeviceModel } from "../ai/hybrid";
import { useOnline } from "../ui/useOnline";

const NANO_TEXT: Record<OnDeviceStatus, string> = {
  available: "Gemini Nano ready on this device",
  downloadable: "Gemini Nano can be downloaded",
  downloading: "Gemini Nano is downloading",
  unavailable: "Gemini Nano unavailable here → cloud fallback",
};

export function CapabilityBanner({ fb, nano, onNanoChange }: { fb: Fb | null; nano: OnDeviceStatus; onNanoChange: () => void }) {
  const online = useOnline();
  const [progress, setProgress] = useState<number | null>(null);
  const [appCheck, setAppCheck] = useState<"ok" | "pending" | "error" | "off">(fb ? "pending" : "off");

  useEffect(() => {
    if (!fb) return;
    getToken(fb.appCheck)
      .then(() => setAppCheck("ok"))
      .catch(() => setAppCheck("error"));
  }, [fb]);

  const download = async () => {
    if (!fb) return;
    setProgress(0);
    try {
      await startDeviceModel(fb, (p) => setProgress(p));
    } finally {
      setProgress(null);
      onNanoChange();
    }
  };

  const dot = (ok: boolean, warn = false) => <span className={`dot ${ok ? "ok" : warn ? "warn" : "bad"}`} aria-hidden />;
  return (
    <div className="banner" role="status" aria-label="Device capabilities">
      <span className="chip">{dot(online)}<b>{online ? "Online" : "Offline"}</b></span>
      <span className="chip">
        {dot(nano === "available", nano !== "unavailable")}
        {NANO_TEXT[nano]}
        {nano === "downloadable" && fb && progress === null && (
          <button className="link" onClick={download}>Download</button>
        )}
        {progress !== null && ` ${Math.round(progress * 100)}%`}
      </span>
      <span className="chip">{dot(appCheck === "ok", appCheck === "pending")}App Check: {appCheck}</span>
      <span className="chip muted">
        {firebaseConfigured ? `Cloud model: ${rcValue("cloud_model_fast")}` : "Firebase not configured: offline packs only"}
        {rcValue("cloud_kill_switch") ? " · cloud kill switch ON" : ""}
      </span>
    </div>
  );
}
