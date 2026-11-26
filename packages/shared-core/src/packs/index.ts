import router from "./starter/router.json";
import washer from "./starter/washer.json";
import monitor from "./starter/monitor.json";
import bike from "./starter/bike.json";
import { RepairPack } from "../schemas/repairPack";
import type { DeviceType } from "../schemas/diagnosis";

export const STARTER_PACKS: RepairPack[] = [router, washer, monitor, bike].map((p) => RepairPack.parse(p));

export function packFor(category: DeviceType, packs: RepairPack[] = STARTER_PACKS): RepairPack | undefined {
  // modem shares the router pack
  const cat = category === "modem" ? "router" : category;
  return packs.find((p) => p.device.category === cat);
}

/** Look an error code up in a pack (case and spacing insensitive). */
export function lookupErrorCode(pack: RepairPack, code: string) {
  const norm = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();
  return pack.errorCodes.find((e) => norm(e.code) === norm(code));
}
