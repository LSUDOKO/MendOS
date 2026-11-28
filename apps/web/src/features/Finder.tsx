import { useState } from "react";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { findLocalHelp, type FinderResult } from "../ai/cloudPipelines";

/** F15: Local parts, repair café, licensed pro, and e-waste drop-off finder via Google Maps grounding. */
export function Finder({ fb, kind, defaultQuery }: {
  fb: Fb | null;
  kind: "parts" | "repair_cafe" | "pro" | "ewaste";
  defaultQuery: string;
}) {
  const [city, setCity] = useState("");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | undefined>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<FinderResult | null>(null);

  if (!rcValue("feature_maps_finder")) return null;

  const titles: Record<typeof kind, string> = {
    parts: "Find replacement parts or a repair café",
    repair_cafe: "Find a nearby community repair café",
    pro: "Find a qualified technician or e-waste drop-off",
    ewaste: "Find a certified e-waste recycler",
  };

  const askGeo = () => {
    if (!navigator.geolocation) return setErr("Browser geolocation is unavailable; type your city or area instead.");
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ latitude: p.coords.latitude, longitude: p.coords.longitude }); setErr(""); },
      () => setErr("Location permission denied; type your city or area instead."),
    );
  };

  const search = async () => {
    if (!fb) return setErr("Firebase is not configured.");
    if (!navigator.onLine) return setErr("You are offline. Reconnect to search nearby places.");
    if (!city.trim() && !coords) return setErr("Enter your city/area or share approximate location first.");
    setBusy(true);
    setErr("");
    try {
      setRes(await findLocalHelp(fb, { kind, queryText: defaultQuery, locationText: city.trim(), coords }));
    } catch (e) {
      setErr((e as Error).message || "Maps search failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel" style={{ marginTop: 12 }}>
      <h3>{titles[kind]}</h3>
      <p className="small muted">Uses Google Maps grounding in the cloud. Only your search query and the location you provide are sent.</p>
      <div className="row" style={{ marginTop: 8 }}>
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City or neighborhood (e.g. Bengaluru, Austin TX)"
          aria-label="City or neighborhood"
          style={{ flex: 1, minWidth: 200 }}
        />
        <button type="button" onClick={askGeo}>{coords ? "Location set ✓" : "Use my location"}</button>
        <button type="button" className="primary" disabled={busy} onClick={() => void search()}>
          {busy ? "Searching…" : "Find nearby"}
        </button>
      </div>
      {err && <p role="alert" className="small" style={{ color: "var(--danger)", marginTop: 8 }}>{err}</p>}
      {res && (
        <div style={{ marginTop: 12 }}>
          <p style={{ whiteSpace: "pre-wrap" }}>{res.text}</p>
          {res.places.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <p className="small muted">Google Maps sources:</p>
              <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                {res.places.map((p) => (
                  <li key={p.uri}>
                    <a href={p.uri} target="_blank" rel="noreferrer">{p.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
