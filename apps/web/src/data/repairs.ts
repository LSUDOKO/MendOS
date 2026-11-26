import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { scrub, type DeviceType } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";

export type RepairLog = {
  id: string;
  category: DeviceType;
  faultId: string;
  faultLabel: string;
  symptomSummary: string;
  outcome: "fixed" | "not_fixed" | "pro";
  replacementPriceUsd?: [number, number];
  platform: "web" | "android";
  createdAt: number;
  synced: boolean;
};

const LOCAL = "mendos.repairs.local.v1";
const readLocal = (): RepairLog[] => JSON.parse(localStorage.getItem(LOCAL) ?? "[]");

/** F10: write to Firestore (offline-persistent) when signed in, else keep on this device. */
export async function logRepair(fb: Fb | null, r: Omit<RepairLog, "id" | "createdAt" | "synced" | "platform">) {
  // Free text is scrubbed before it is stored anywhere; rules reject secrets as a second line.
  const clean = { ...r, symptomSummary: scrub(r.symptomSummary).text.slice(0, 500), platform: "web" as const };
  const uid = fb?.auth.currentUser?.uid;
  if (fb && uid) {
    // Not awaited: with the persistent cache this resolves only after the server acks, which offline may be never.
    // Firestore rejects undefined values, so drop them (e.g. no replacement price in the pack).
    const data = Object.fromEntries(Object.entries(clean).filter(([, v]) => v !== undefined));
    void addDoc(collection(fb.db, "users", uid, "repairs"), { ...data, createdAt: serverTimestamp() })
      .catch((e) => console.error("Repair log was not saved:", e));
    return;
  }
  const local: RepairLog = { ...clean, id: crypto.randomUUID(), createdAt: Date.now(), synced: false };
  localStorage.setItem(LOCAL, JSON.stringify([local, ...readLocal()]));
  dispatchEvent(new Event("mendos-repairs"));
}

export function watchRepairs(fb: Fb | null, cb: (rows: RepairLog[]) => void): () => void {
  const emitLocal = () => cb(readLocal());
  const uid = fb?.auth.currentUser?.uid;
  if (!fb || !uid) {
    emitLocal();
    addEventListener("mendos-repairs", emitLocal);
    return () => removeEventListener("mendos-repairs", emitLocal);
  }
  const q = query(collection(fb.db, "users", uid, "repairs"), orderBy("createdAt", "desc"));
  let remote: RepairLog[] = [];
  const emit = () => cb([...remote, ...readLocal()]);
  addEventListener("mendos-repairs", emit);
  const stop = onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
    remote = snap.docs.map((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      return { ...(x as Omit<RepairLog, "id" | "createdAt" | "synced">), id: d.id, createdAt: x.createdAt?.toMillis?.() ?? Date.now(), synced: !d.metadata.hasPendingWrites };
    });
    emit();
  });
  return () => { stop(); removeEventListener("mendos-repairs", emit); };
}
