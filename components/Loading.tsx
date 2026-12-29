// Grey shapes in the place of a page that's still loading.
export default function Loading({ rows = 4, chat = false }: { rows?: number; chat?: boolean }) {
  return (
    <section className={chat ? "ghosts chat-ghosts" : "band page ghosts"} aria-busy="true"><div className="in"><span className="sr" role="status">Loading</span>
      {!chat && <i className="g-title" />}{Array.from({ length: rows }, (_, i) => <i key={i} />)}</div></section>
  );
}
