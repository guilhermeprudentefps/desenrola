import { ImageResponse } from "next/og";

export const alt = "Desenrola: lojas e motoboys da mesma região";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Imagem de compartilhamento (WhatsApp, redes sociais). Só identidade visual, sem pessoas ou dados. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#111111", color: "#fff", padding: 72, position: "relative" }}>
        <div style={{ position: "absolute", right: -160, top: -160, width: 620, height: 620, borderRadius: 9999, background: "rgba(255,77,0,0.35)", filter: "blur(80px)", display: "flex" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="72" height="72" viewBox="0 0 48 48">
            <rect width="48" height="48" rx="14" fill="#FF4D00" />
            <path d="M20 12h6.5C34 12 39 17 39 24s-5 12-12.5 12H20V12Zm6 6v12h.6c3.9 0 6.4-2.4 6.4-6s-2.5-6-6.4-6H26Z" fill="#fff" />
            <path d="M8 17h9M5 24h12M8 31h9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1 }}>DESENROLA</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Mais que entregas.</span>
          <span style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: "#FF4D00" }}>São oportunidades.</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "rgba(255,255,255,0.7)" }}>
          <span>Lojas e motoboys da mesma região</span>
          <span style={{ color: "#fff" }}>Motoboys usam de graça</span>
        </div>
      </div>
    ),
    size,
  );
}
