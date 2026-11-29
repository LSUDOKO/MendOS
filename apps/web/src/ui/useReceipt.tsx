import { useState, type ReactNode } from "react";
import { buildTrustReceipt, type Finding, type TrustReceipt as Receipt } from "@mendos/shared-core";
import { TrustReceipt } from "../features/TrustReceipt";

type Ask = (o: { payload: unknown; findings: Finding[]; localOnly?: Array<{ label: string; bytes: number }>; attachments?: Array<{ label: string; bytes: number }>; destination?: string }) => Promise<boolean>;

/** Shows the Trust Receipt and resolves true on Send, false on Cancel. */
export function useReceipt(): [ReactNode, Ask] {
  const [open, setOpen] = useState<{ receipt: Receipt; done: (ok: boolean) => void } | null>(null);
  const ask: Ask = (o) =>
    new Promise((done) =>
      setOpen({ receipt: buildTrustReceipt({ payload: o.payload, findings: o.findings, localOnlyItems: o.localOnly ?? [], attachments: o.attachments, destination: o.destination }), done }),
    );
  const el = open && (
    <TrustReceipt
      receipt={open.receipt}
      onSend={() => { open.done(true); setOpen(null); }}
      onCancel={() => { open.done(false); setOpen(null); }}
    />
  );
  return [el, ask];
}
