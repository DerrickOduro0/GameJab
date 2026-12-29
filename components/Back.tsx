import Link from "next/link";

// One step up. Every page inside something has one, in the same place.
export default function Back({ href, children }: { href: string; children: string }) {
  return <Link className="back" href={href}><svg viewBox="0 0 24 24" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>{children}</Link>;
}
