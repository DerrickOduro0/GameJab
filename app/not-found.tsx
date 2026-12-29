import Link from "next/link";

export default function NotFound() {
  return <section className="band page"><div className="in"><h1>That page isn&apos;t here</h1><p>The link may be old, or the cup may have been removed.</p><div className="acts"><Link className="btn" href="/cups">See all cups</Link></div></div></section>;
}
