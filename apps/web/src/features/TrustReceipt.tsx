import { useEffect, useRef } from "react";
import type { TrustReceipt as Receipt } from "@mendos/shared-core";

/** F5: shown before any cloud call that includes user content. */
export function TrustReceipt({ receipt, onSend, onCancel }: { receipt: Receipt; onSend: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" }));
    a.download = "audit-receipt.json";
    a.click();
  };

  return (
    <dialog ref={ref} onCancel={onCancel} aria-labelledby="tr-title">
      <h2 id="tr-title">Trust Receipt</h2>
      <p className="small muted">Destination: {receipt.destination}</p>
      <div className="receipt">
        <div>
          <h3>Kept on this device</h3>
          {receipt.keptOnDevice.length ? (
            <ul>{receipt.keptOnDevice.map((k) => <li key={k}>{k}</li>)}</ul>
          ) : (
            <p className="muted">Nothing private was found.</p>
          )}
          <p className="small muted">{receipt.bytesKept.toLocaleString()} bytes stay local</p>
        </div>
        <div>
          <h3>Will be sent</h3>
          <pre>{JSON.stringify(receipt.willSend, null, 2)}</pre>
          {receipt.attachments.length > 0 && (
            <ul>{receipt.attachments.map((a) => <li key={a.label}>{a.label} ({a.bytes.toLocaleString()} bytes)</li>)}</ul>
          )}
          <p className="small muted">{receipt.bytesSent.toLocaleString()} bytes sent</p>
        </div>
      </div>
      <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
        <button className="link" onClick={download}>Download receipt</button>
        <div className="row">
          <button onClick={() => { ref.current?.close(); onCancel(); }}>Cancel</button>
          <button className="primary" onClick={() => { ref.current?.close(); onSend(); }}>Send</button>
        </div>
      </div>
    </dialog>
  );
}
