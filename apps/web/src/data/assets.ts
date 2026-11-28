import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { RepairPack, scrub, type DeviceType } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";

export type HomeAsset = {
  id: string;
  category: DeviceType;
  brand: string;
  model: string;
  notes?: string;
  createdAt: number;
};

const LOCAL_ASSETS = "mendos.assets.local.v1";
const LOCAL_PACKS = "mendos.packs.custom.v1";
const LOCAL_AUDIO = "mendos.audio.baselines.v1";

const readAssetsLocal = (): HomeAsset[] => JSON.parse(localStorage.getItem(LOCAL_ASSETS) ?? "[]");

export async function addAsset(fb: Fb | null, asset: Omit<HomeAsset, "id" | "createdAt">) {
  const clean = {
    category: asset.category,
    brand: scrub(asset.brand).text.slice(0, 80),
    model: scrub(asset.model).text.slice(0, 80),
    notes: asset.notes ? scrub(asset.notes).text.slice(0, 300) : "",
  };
  const uid = fb?.auth.currentUser?.uid;
  if (fb && uid) {
    void addDoc(collection(fb.db, "users", uid, "assets"), { ...clean, createdAt: serverTimestamp() })
      .catch((e) => console.error("Asset was not saved:", e));
    return;
  }
  const local: HomeAsset = { ...clean, id: crypto.randomUUID(), createdAt: Date.now() };
  localStorage.setItem(LOCAL_ASSETS, JSON.stringify([local, ...readAssetsLocal()]));
  dispatchEvent(new Event("mendos-assets"));
}

export async function removeAsset(fb: Fb | null, id: string) {
  const uid = fb?.auth.currentUser?.uid;
  if (fb && uid) {
    void deleteDoc(doc(fb.db, "users", uid, "assets", id)).catch(() => undefined);
  }
  localStorage.setItem(LOCAL_ASSETS, JSON.stringify(readAssetsLocal().filter((a) => a.id !== id)));
  dispatchEvent(new Event("mendos-assets"));
}

export function watchAssets(fb: Fb | null, cb: (rows: HomeAsset[]) => void): () => void {
  const emitLocal = () => cb(readAssetsLocal());
  const uid = fb?.auth.currentUser?.uid;
  if (!fb || !uid) {
    emitLocal();
    addEventListener("mendos-assets", emitLocal);
    return () => removeEventListener("mendos-assets", emitLocal);
  }
  const q = query(collection(fb.db, "users", uid, "assets"), orderBy("createdAt", "desc"));
  let remote: HomeAsset[] = [];
  const emit = () => cb([...remote, ...readAssetsLocal()]);
  addEventListener("mendos-assets", emit);
  const stop = onSnapshot(q, (snap) => {
    remote = snap.docs.map((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      return {
        id: d.id,
        category: x.category as DeviceType,
        brand: String(x.brand ?? ""),
        model: String(x.model ?? ""),
        notes: typeof x.notes === "string" ? x.notes : "",
        createdAt: x.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
    emit();
  });
  return () => {
    stop();
    removeEventListener("mendos-assets", emit);
  };
}

export function saveCustomPack(fb: Fb | null, pack: RepairPack) {
  const existing = loadCustomPacks().filter((p) => p.packId !== pack.packId);
  localStorage.setItem(LOCAL_PACKS, JSON.stringify([pack, ...existing]));
  const uid = fb?.auth.currentUser?.uid;
  if (fb && uid) {
    void setDoc(doc(fb.db, "users", uid, "packs", pack.packId), pack).catch(() => undefined);
  }
}

export function loadCustomPacks(): RepairPack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_PACKS) ?? "[]") as unknown[];
    return raw.flatMap((p) => {
      const parsed = RepairPack.safeParse(p);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

export type AudioBaseline = {
  id: string;
  label: string;
  category: DeviceType;
  bands: number[];
  recordedAt: number;
};

export function loadAudioBaselines(): AudioBaseline[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_AUDIO) ?? "[]");
  } catch {
    return [];
  }
}

export function saveAudioBaseline(b: AudioBaseline) {
  const list = [b, ...loadAudioBaselines().filter((x) => x.id !== b.id)].slice(0, 20);
  localStorage.setItem(LOCAL_AUDIO, JSON.stringify(list));
}
