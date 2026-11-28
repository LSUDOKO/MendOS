import { useEffect, useRef, useState } from "react";

/** F5: Client-side canvas redaction brush so users can black out Wi-Fi keys/serials before cloud upload. */
export function ImageRedactor({ imageUrl, onApply, onCancel }: {
  imageUrl: string;
  onApply: (redacted: { base64: string; mimeType: "image/png"; bytes: number; url: string }) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = canvasRef.current;
      if (!c) return;
      const scale = Math.min(1, 640 / img.width);
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        setReady(true);
      }
    };
    img.src = imageUrl;
  }, [imageUrl]);

  const paintAt = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * c.width;
    const y = ((clientY - rect.top) / rect.height) * c.height;
    ctx.fillStyle = "#111";
    ctx.fillRect(x - 18, y - 12, 36, 24);
  };

  const finish = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.toBlob((blob) => {
      if (!blob) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result);
        const base64 = dataUrl.split(",")[1] ?? "";
        onApply({
          base64,
          mimeType: "image/png",
          bytes: blob.size,
          url: URL.createObjectURL(blob),
        });
      };
      reader.readAsDataURL(blob);
    }, "image/png");
  };

  return (
    <div className="panel" style={{ marginTop: 8 }}>
      <p className="small"><b>Paint over sensitive details</b> (passwords, MAC, serials), then click Apply redaction.</p>
      <canvas
        ref={canvasRef}
        style={{ width: "100%", maxWidth: 480, border: "1px solid var(--line)", borderRadius: 8, touchAction: "none", cursor: "crosshair" }}
        onPointerDown={(e) => { drawingRef.current = true; paintAt(e.clientX, e.clientY); }}
        onPointerMove={(e) => { if (drawingRef.current) paintAt(e.clientX, e.clientY); }}
        onPointerUp={() => { drawingRef.current = false; }}
        onPointerLeave={() => { drawingRef.current = false; }}
      />
      <div className="row" style={{ marginTop: 8 }}>
        <button type="button" className="primary" disabled={!ready} onClick={finish}>Apply redaction & allow cloud</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
