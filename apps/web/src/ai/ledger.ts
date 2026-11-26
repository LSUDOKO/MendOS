import { LedgerEntry } from "@mendos/shared-core";

const KEY = "mendos.ledger.v1";
let rows: LedgerEntry[] = load();
const subs = new Set<() => void>();

function load(): LedgerEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown[];
    return raw.flatMap((r) => {
      const p = LedgerEntry.safeParse(r);
      return p.success ? [p.data] : [];
    });
  } catch {
    return [];
  }
}

export function record(entry: LedgerEntry) {
  rows = [LedgerEntry.parse(entry), ...rows].slice(0, 200);
  localStorage.setItem(KEY, JSON.stringify(rows));
  subs.forEach((f) => f());
}

export const ledger = {
  all: () => rows,
  subscribe(f: () => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
  clear() {
    rows = [];
    localStorage.removeItem(KEY);
    subs.forEach((f) => f());
  },
  export() {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mendos-ledger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  },
};
