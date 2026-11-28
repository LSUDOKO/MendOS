import { useRef, useState } from "react";
import { compareSpectra, DEFAULT_BANDS, DEVICE_TYPES, normalizeBandEnergies, type DeviceType, type SpectralComparison } from "@mendos/shared-core";
import { loadAudioBaselines, saveAudioBaseline, type AudioBaseline } from "../data/assets";

/** R7: Listen Mode — record a 4-second spectral baseline or compare a noisy device against it. */
export function ListenMode() {
  const [category, setCategory] = useState<DeviceType>("washer");
  const [label, setLabel] = useState("My washing machine");
  const [baselines, setBaselines] = useState<AudioBaseline[]>(() => loadAudioBaselines());
  const [selectedId, setSelectedId] = useState<string>(() => loadAudioBaselines()[0]?.id ?? "");
  const [recording, setRecording] = useState(false);
  const [err, setErr] = useState("");
  const [latestBands, setLatestBands] = useState<number[] | null>(null);
  const [comparison, setComparison] = useState<SpectralComparison | null>(null);
  const busyRef = useRef(false);

  const captureSpectrum = async (mode: "baseline" | "check") => {
    if (busyRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr("Microphone access is not supported in this browser.");
      return;
    }
    busyRef.current = true;
    setRecording(true);
    setErr("");
    setComparison(null);

    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      const bins = new Float32Array(analyser.frequencyBinCount);
      const accum = new Float64Array(analyser.frequencyBinCount);
      const frames = 20;

      for (let i = 0; i < frames; i++) {
        await new Promise((r) => setTimeout(r, 150));
        analyser.getFloatFrequencyData(bins);
        for (let j = 0; j < bins.length; j++) {
          // Convert dBFS (-120..0) to linear magnitude
          const db = Number.isFinite(bins[j]) ? Math.max(-120, bins[j]!) : -120;
          accum[j] = (accum[j] ?? 0) + Math.pow(10, db / 20);
        }
      }

      const avg = Array.from(accum, (v) => v / frames);
      const bands = normalizeBandEnergies(avg, ctx.sampleRate);
      setLatestBands(bands);

      if (mode === "baseline") {
        const entry: AudioBaseline = {
          id: `${category}-${Date.now()}`,
          label: label.trim() || category,
          category,
          bands,
          recordedAt: Date.now(),
        };
        saveAudioBaseline(entry);
        const updated = loadAudioBaselines();
        setBaselines(updated);
        setSelectedId(entry.id);
      } else {
        const target = baselines.find((b) => b.id === selectedId);
        if (!target) {
          setErr("Record a healthy baseline first before comparing.");
        } else {
          setComparison(compareSpectra(target.bands, bands));
        }
      }
    } catch (e) {
      setErr((e as Error).message || "Could not record audio.");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      await ctx?.close().catch(() => undefined);
      busyRef.current = false;
      setRecording(false);
    }
  };

  return (
    <div className="panel">
      <h2>Listen Mode (Experimental)</h2>
      <p className="small muted">
        Record a 3-second sound fingerprint when a fan, pump, or motor is healthy. No raw audio is saved — only 8 normalized frequency band levels stay on your device.
      </p>
      <div className="grid2" style={{ marginTop: 10 }}>
        <div>
          <label htmlFor="listen-cat">Device type</label>
          <select id="listen-cat" value={category} onChange={(e) => setCategory(e.target.value as DeviceType)}>
            {DEVICE_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="listen-label">Device label</label>
          <input id="listen-label" type="text" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" disabled={recording} onClick={() => void captureSpectrum("baseline")}>
          {recording ? "Listening (3 s)…" : "Record healthy baseline"}
        </button>
        {baselines.length > 0 && (
          <>
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} aria-label="Saved baseline">
              {baselines.map((b) => (
                <option key={b.id} value={b.id}>{b.label} ({new Date(b.recordedAt).toLocaleDateString()})</option>
              ))}
            </select>
            <button type="button" className="primary" disabled={recording} onClick={() => void captureSpectrum("check")}>
              {recording ? "Listening (3 s)…" : "Compare current sound"}
            </button>
          </>
        )}
      </div>

      {err && <p role="alert" className="small" style={{ color: "var(--danger)", marginTop: 8 }}>{err}</p>}

      {latestBands && (
        <div style={{ marginTop: 12 }}>
          <p className="small muted">Latest spectral fingerprint (50 Hz – 8 kHz):</p>
          {DEFAULT_BANDS.map((b, i) => (
            <div className="hyp" key={b.label}>
              <span>{b.label.replace("_", " ")}</span>
              <div className="bar"><span style={{ width: `${Math.round((latestBands[i] ?? 0) * 100)}%` }} /></div>
            </div>
          ))}
        </div>
      )}

      {comparison && (
        <div className="notice" style={{ marginTop: 12 }}>
          <b>{comparison.verdict.replaceAll("_", " ").toUpperCase()}:</b> {comparison.summary}
          <p className="small muted" style={{ margin: "4px 0 0" }}>
            Cosine distance: {comparison.cosineDistance} · Max band shift: {comparison.maxBandDelta} ({comparison.shiftedBand})
          </p>
        </div>
      )}
    </div>
  );
}
