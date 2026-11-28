import { z } from "zod";
import { RepairPack } from "../schemas/repairPack";
import { evaluate } from "../safety/safetyGate";

/** Gemini's responseJsonSchema rejects tuple forms (`prefixItems` / `items: false`); use a fixed-length array instead. */
function noTuples(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(noTuples);
  if (!node || typeof node !== "object") return node;
  const o = Object.fromEntries(Object.entries(node).map(([k, v]) => [k, noTuples(v)])) as Record<string, unknown>;
  const tuple = (o.prefixItems ?? (Array.isArray(o.items) ? o.items : null)) as unknown[] | null;
  if (tuple) {
    delete o.prefixItems;
    o.items = tuple[0] ?? {};
    o.minItems = tuple.length;
    o.maxItems = tuple.length;
  } else if (o.items === false) delete o.items;
  return o;
}

export function repairPackJsonSchema(): Record<string, unknown> {
  return noTuples(z.toJSONSchema(RepairPack, { target: "draft-7", io: "input" })) as Record<string, unknown>;
}

/**
 * Safety + provenance gate for a model-compiled pack. The model's own claims are not trusted:
 * review status is forced to unreviewed, sources come only from grounding metadata, and any
 * procedure the deterministic safety gate locks is removed.
 */
export function gateCompiledPack(
  raw: unknown,
  opts: { sources: Array<{ title: string; url: string }>; extraLocked?: readonly string[] },
): { ok: true; pack: RepairPack; dropped: string[] } | { ok: false; error: string } {
  const parsed = RepairPack.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const p = parsed.data;
  const dropped: string[] = [];
  const faultIds = new Set(p.faultModel.faults.map((f) => f.id));
  const procedures = p.procedures.filter((proc) => faultIds.has(proc.faultId)).filter((proc) => {
    const d = evaluate({
      intent: { category: p.device.category, goal: proc.title, action: proc.title },
      texts: [proc.title, ...proc.steps.map((s) => s.text)],
      modelProposal: proc.hazardClass,
      extraLocked: opts.extraLocked,
    });
    if (d.locked) dropped.push(proc.title);
    return !d.locked;
  });
  return {
    ok: true,
    dropped,
    pack: {
      ...p,
      reviewStatus: opts.sources.length ? "generated_unreviewed" : "needs_sources",
      sources: opts.sources,
      procedures,
    },
  };
}
