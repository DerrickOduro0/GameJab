"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <section className="band page"><div className="in"><h1>Something went wrong</h1><p>The page couldn&apos;t load. Try again in a moment.</p><div className="acts"><button className="btn" onClick={reset}>Try again</button></div></div></section>;
}
