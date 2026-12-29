"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function DeskTabs({ links }: { links: [string, string, number?][] }) {
  const path = usePathname();
  const on = (href: string) => (href === "/organiser" ? path === href || path.startsWith("/organiser/cups") : path.startsWith(href));
  return <nav className="tabs" aria-label="Dashboard">{links.map(([href, label, n]) => <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}>{label}{n ? <b className="badge">{n}</b> : null}</Link>)}</nav>;
}
