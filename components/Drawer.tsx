"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

// The side menu. It slides in from the left on a phone and drops down under your picture on a computer.
export default function Drawer({ face, children }: { face: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);
  const path = usePathname();
  const close = () => box.current?.close();
  useEffect(() => {
    close();
    for (const a of box.current?.querySelectorAll("a") ?? []) if (a.getAttribute("href") === path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }, [path]);
  return (
    <>
      <button type="button" className="menu-btn" aria-label="Menu" aria-haspopup="dialog" onClick={() => box.current?.showModal()}><svg viewBox="0 0 24 24" aria-hidden><path d="M3 5h18v2.500H3zM3 10.750h18v2.500H3zM3 16.500h18V19H3z" /></svg>{face}</button>
      <dialog ref={box} className="drawer" aria-label="Menu" onSubmit={close}
        onClick={(e) => { if (e.target === box.current || (e.target as Element).closest("a, .x")) close(); }}
        onTouchStart={(e) => { start.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (start.current !== null && start.current - e.changedTouches[0].clientX > 70) close(); start.current = null; }}>
        <div>{children}</div>
      </dialog>
    </>
  );
}
