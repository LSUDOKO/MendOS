import { useState } from "react";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { finderPayload, findLocalHelp, friendlyError, type FinderResult } from "../ai/cloudPipelines";
import { useReceipt } from "../ui/useReceipt";
import { mapsSearchUrl } from "../data/osm";
import { Badge } from "../ui/Badge";

/** F15: parts / repair café / technician / e-waste finder: Maps grounding, else OpenStreetMap data. */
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
  const [receipt, ask] = useReceipt();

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
    const opts = { kind, queryText: defaultQuery, locationText: city.trim(), coords };
    const { payload, findings } = finderPayload(opts);
    if (!(await ask({ payload, findings, destination: "Google Maps grounding via Firebase AI Logic; if that fails, OpenStreetMap (Nominatim + Overpass)" }))) return;
    setBusy(true);
    setErr("");
    setRes(null);
    try {
      setRes(await findLocalHelp(fb, opts));
    } catch (e) {
      setErr((e as Error).message.length < 200 ? (e as Error).message : friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel" style={{ marginTop: 12 }}>
      <h3>{titles[kind]}</h3>
      <p className="small muted">Uses Google Maps grounding in the cloud, or OpenStreetMap if that is unavailable. Only the search query and the location you give are sent, and you see them first.</p>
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
      {err && (
        <p role="alert" className="small" style={{ color: "var(--danger)", marginTop: 8 }}>
          {err}{" "}
          {(city.trim() || coords) && (
            <a href={mapsSearchUrl(kind, city.trim() || `${coords!.latitude},${coords!.longitude}`)} target="_blank" rel="noreferrer">
              Open a map search instead (no AI)
            </a>
          )}
        </p>
      )}
      {res && (
        <div style={{ marginTop: 12 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="small muted">{res.provider === "google_maps_grounding" ? "Google Maps grounding" : "OpenStreetMap data (no AI)"}</span>
            <Badge source={res.source} />
          </div>
          {res.note && <p className="small muted">{res.note}</p>}
          {res.text && <p style={{ whiteSpace: "pre-wrap" }}>{res.text}</p>}
          {res.places.length > 0 && (
            <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
              {res.places.map((p) => (
                <li key={p.uri}>
                  <a href={p.uri} target="_blank" rel="noreferrer">{p.title}</a>
                  {p.address && <span className="small muted"> · {p.address}</span>}
                  {p.distanceKm !== undefined && <span className="small muted"> · {p.distanceKm} km</span>}
                </li>
              ))}
            </ul>
          )}
          {res.provider === "openstreetmap" && <p className="small muted">© OpenStreetMap contributors (ODbL).</p>}
        </div>
      )}
      {receipt}
    </div>
  );
}
