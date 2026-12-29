import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };

// The picture shown when a link is shared on WhatsApp, X and so on.
export function shareImage(title: string, line: string) {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, color: "#fff", background: "linear-gradient(135deg, #1c1238 30%, #6d2560 65%, #ff6a4a)" }}>
      <div style={{ display: "flex", fontSize: 40 }}>GameJab</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: title.length > 26 ? 76 : 108, lineHeight: 1.05 }}>{title}</div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 42 }}>{line}</div>
      </div>
      <div style={{ display: "flex", height: 16, width: 220, background: "#ffc53d" }} />
    </div>, ogSize);
}
