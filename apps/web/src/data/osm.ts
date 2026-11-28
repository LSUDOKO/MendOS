// Real place data from OpenStreetMap (Nominatim geocoding + Overpass). No AI involved.
export type FinderKind = "parts" | "repair_cafe" | "pro" | "ewaste";
export type OsmPlace = { title: string; uri: string; address: string; distanceKm: number };

const FILTERS: Record<FinderKind, string[]> = {
  parts: ['["shop"~"^(electronics|hardware|appliance|computer|mobile_phone|bicycle|electrical)$"]'],
  repair_cafe: ['["repair_cafe"="yes"]', '["amenity"="repair_cafe"]', '["craft"="electronics_repair"]', '["shop"="repair"]'],
  pro: ['["craft"~"^(electronics_repair|electrician|appliance_repair)$"]', '["shop"~"^(repair|electronics_repair)$"]', '["service:electronics:repair"="yes"]'],
  ewaste: [
    '["amenity"="recycling"]["recycling:electrical_appliances"="yes"]',
    '["amenity"="recycling"]["recycling:small_appliances"="yes"]',
    '["amenity"="recycling"]["recycling:electronics"="yes"]',
    '["amenity"="recycling"]["recycling:batteries"="yes"]',
  ],
};

export async function geocode(text: string): Promise<{ latitude: number; longitude: number } | null> {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(text)}`, {
    headers: { Accept: "application/json" },
  });
  if (!r.ok) throw new Error(`Geocoding failed (${r.status})`);
  const j = (await r.json()) as Array<{ lat: string; lon: string }>;
  return j[0] ? { latitude: Number(j[0].lat), longitude: Number(j[0].lon) } : null;
}

export function overpassQuery(kind: FinderKind, c: { latitude: number; longitude: number }, radiusM = 8000) {
  const around = `(around:${radiusM},${c.latitude.toFixed(5)},${c.longitude.toFixed(5)})`;
  return `[out:json][timeout:20];(${FILTERS[kind].map((f) => `nwr${f}${around};`).join("")});out center 40;`;
}

function km(a: { latitude: number; longitude: number }, lat: number, lon: number) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat - a.latitude) * rad, dLon = (lon - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export function placesFromOverpass(json: { elements?: El[] }, from: { latitude: number; longitude: number }, max = 8): OsmPlace[] {
  return (json.elements ?? [])
    .flatMap((e) => {
      const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags ?? {};
      if (lat === undefined || lon === undefined) return [];
      const title = t.name ?? t.operator ?? (t.amenity === "recycling" ? "Recycling point (electronics)" : null);
      if (!title) return [];
      const address = [t["addr:housenumber"], t["addr:street"], t["addr:city"]].filter(Boolean).join(" ");
      return [{ title, uri: `https://www.openstreetmap.org/${e.type}/${e.id}`, address, distanceKm: Math.round(km(from, lat, lon) * 10) / 10 }];
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, max);
}

// Public Overpass instances; the main one is often overloaded, so try the next on failure.
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

export async function osmNearby(kind: FinderKind, c: { latitude: number; longitude: number }): Promise<OsmPlace[]> {
  let last = "";
  for (const url of [...OVERPASS, ...OVERPASS]) { // two passes: public servers often recover within seconds
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(overpassQuery(kind, c))}`,
        signal: AbortSignal.timeout(25_000),
      });
      if (r.ok) return placesFromOverpass(await r.json(), c);
      last = `HTTP ${r.status}`;
      await new Promise((ok) => setTimeout(ok, 1500));
    } catch (e) {
      last = (e as Error).name === "TimeoutError" ? "timeout" : "network error";
    }
  }
  throw new Error(`OpenStreetMap search failed on all servers (${last}).`);
}

/** Plain map search link (no AI, no API call) for when every lookup fails. */
export function mapsSearchUrl(kind: FinderKind, location: string) {
  const what: Record<FinderKind, string> = { parts: "electronics parts store", repair_cafe: "repair cafe", pro: "appliance repair technician", ewaste: "e-waste recycling" };
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${what[kind]} near ${location}`)}`;
}
