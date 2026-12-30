"use client";

// Shown when even the page frame can't load, such as when the database is too busy.
export default function GlobalError() {
  return (
    <html lang="en"><body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: 12, padding: 24, textAlign: "center", background: "#000000", color: "#f7f8fa", font: "16px/1.5 system-ui, sans-serif" }}>
      <title>GameJab</title>
      <h1 style={{ margin: 0, fontSize: 24 }}>GameJab is busy</h1>
      <p style={{ margin: 0, color: "#aeb4c2" }}>The page couldn&apos;t load. Wait a few seconds and try again.</p>
      <button type="button" onClick={() => location.reload()} style={{ justifySelf: "center", minHeight: 46, padding: "0 22px", border: 0, borderRadius: 9, background: "#ffd60a", color: "#1a1600", font: "inherit", fontWeight: 700, cursor: "pointer" }}>Try again</button>
    </body></html>
  );
}
