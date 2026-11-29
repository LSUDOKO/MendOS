/**
 * Deterministic credential scrubber. Runs before every cloud call.
 * Masks keep the type of the secret (`[WIFI_KEY]`, `[MAC_1]`) so the model can still reason.
 */

export type SecretKind =
  | "WIFI_KEY"
  | "PASSWORD"
  | "PIN"
  | "SSID"
  | "MAC"
  | "SERIAL"
  | "IMEI"
  | "IP"
  | "EMAIL"
  | "PHONE";

export type Finding = { kind: SecretKind; token: string };

type Rule = { kind: SecretKind; re: RegExp; numbered?: boolean; group?: number };

// Order matters: labelled values first, then free-floating patterns.
const RULES: Rule[] = [
  // "Wi-Fi Key: abc123", "WPA2 Key = ...", "Network Key", "PSK", "Passphrase"
  {
    kind: "WIFI_KEY",
    re: /\b((?:wi-?fi|wireless|wlan|wpa2?|wpa3|network|security)\s*(?:key|password|passphrase|pass)|psk|pre-?shared key|passphrase)\s*[:=#-]?\s*([^\s,;]{4,})/gi,
    group: 2,
  },
  { kind: "PASSWORD", re: /\b((?:admin\s*)?(?:password|passwd|pwd|kennwort|mot de passe|contraseña))\s*[:=#-]?\s*([^\s,;]{3,})/gi, group: 2 },
  { kind: "PIN", re: /\b((?:wps\s*)?pin(?:\s*code)?)\s*[:=#-]?\s*(\d{4,8})\b/gi, group: 2 },
  { kind: "SSID", re: /\b((?:ssid|network name|wi-?fi name)(?:\s*\(?(?:2\.4|5)\s*ghz\)?)?)\s*[:=#-]?\s*([^\s,;]{2,})/gi, group: 2 },
  { kind: "SERIAL", re: /\b(s\/n|sn|serial(?:\s*(?:no\.?|number))?)\s*[:=#-]?\s*((?=[a-z-]*\d)[a-z0-9-]{5,})/gi, group: 2 },
  { kind: "IMEI", re: /\b(imei\s*[:=#-]?\s*)?(\d{15})\b/gi, group: 2 },
  { kind: "MAC", re: /\b([0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, numbered: true },
  { kind: "MAC", re: /\b[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}\b/gi, numbered: true },
  // Labelled bare MAC: "MAC 001A2B3C4D5E"
  { kind: "MAC", re: /\b(mac(?:\s*address)?|hw addr|bssid)\s*[:=#-]?\s*([0-9a-f]{12})\b/gi, group: 2, numbered: true },
  { kind: "EMAIL", re: /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi },
  { kind: "IP", re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, numbered: true },
  { kind: "IP", re: /\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/gi, numbered: true },
  { kind: "PHONE", re: /(?<![\w./-])\+?\d[\d\s().-]{7,}\d(?![\w.])/g },
];

const isMask = (s: string) => /^\[[A-Z_]+(?:_\d+)?\]$/.test(s);

export type ScrubResult = { text: string; findings: Finding[] };

export function scrub(input: string): ScrubResult {
  const findings: Finding[] = [];
  const counters = new Map<SecretKind, Map<string, number>>();
  let text = input;

  const maskFor = (kind: SecretKind, value: string, numbered?: boolean) => {
    if (!numbered) return `[${kind}]`;
    const seen = counters.get(kind) ?? new Map<string, number>();
    counters.set(kind, seen);
    const key = value.toLowerCase();
    if (!seen.has(key)) seen.set(key, seen.size + 1);
    return `[${kind}_${seen.get(key)}]`;
  };

  for (const rule of RULES) {
    text = text.replace(rule.re, (...args) => {
      const match = args[0] as string;
      const secret = rule.group ? (args[rule.group] as string | undefined) : match;
      if (!secret || isMask(secret)) return match;
      const mask = maskFor(rule.kind, secret, rule.numbered);
      findings.push({ kind: rule.kind, token: mask });
      return rule.group ? match.slice(0, match.lastIndexOf(secret)) + mask + match.slice(match.lastIndexOf(secret) + secret.length) : mask;
    });
  }
  return { text, findings };
}

/** Recursively scrub every string in a JSON-like value. */
export function scrubDeep<T>(value: T, findings: Finding[] = []): { value: T; findings: Finding[] } {
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") {
      const r = scrub(v);
      findings.push(...r.findings);
      return r.text;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    }
    return v;
  };
  return { value: walk(value) as T, findings };
}

/** Returns the secret patterns still present in a payload. Used as a leak check in dev/test. */
export function findLeaks(payload: string): SecretKind[] {
  return [...new Set(scrub(payload).findings.map((f) => f.kind))];
}

export type TrustReceipt = {
  createdAt: string;
  destination: string;
  keptOnDevice: string[];
  willSend: unknown;
  /** Binary attachments sent with the payload (e.g. a photo), listed with their size. */
  attachments: Array<{ label: string; bytes: number }>;
  bytesSent: number;
  bytesKept: number;
};

export function buildTrustReceipt(opts: {
  payload: unknown;
  findings: Finding[];
  localOnlyItems: Array<{ label: string; bytes: number }>;
  /** Attachments that leave the device with the payload; their bytes count toward bytesSent. */
  attachments?: Array<{ label: string; bytes: number }>;
  destination?: string;
  now?: Date;
}): TrustReceipt {
  const json = JSON.stringify(opts.payload);
  const kept = [
    ...opts.localOnlyItems.map((i) => i.label),
    ...[...new Set(opts.findings.map((f) => f.token))].map((t) => `${t.replace(/[[\]]/g, "").replace(/_\d+$/, "").replace("_", " ")} → ${t}`),
  ];
  return {
    createdAt: (opts.now ?? new Date()).toISOString(),
    destination: opts.destination ?? "Gemini (cloud) via Firebase AI Logic",
    keptOnDevice: kept,
    willSend: opts.payload,
    attachments: opts.attachments ?? [],
    bytesSent: new TextEncoder().encode(json).length + (opts.attachments ?? []).reduce((n, a) => n + a.bytes, 0),
    bytesKept: opts.localOnlyItems.reduce((n, i) => n + i.bytes, 0),
  };
}
