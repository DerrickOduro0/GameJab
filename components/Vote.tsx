"use client";
import { startTransition, useOptimistic } from "react";
import { vote } from "@/app/actions/community";

export default function Vote({ kind, id, score, voted, off }: { kind: "post" | "comment"; id: number; score: number; voted: boolean; off?: boolean }) {
  const [now, flip] = useOptimistic({ score, voted }, (s) => ({ voted: !s.voted, score: s.score + (s.voted ? -1 : 1) }));
  return (
    <button type="button" className="vote" aria-pressed={now.voted} aria-label={`Upvote, ${now.score} so far`} disabled={off}
      onClick={() => startTransition(async () => { flip(null); await vote(kind, id, location.pathname); })}>
      <svg viewBox="0 0 24 24" aria-hidden><path d="M12 4l8 9h-5v7H9v-7H4z" /></svg>{now.score}
    </button>
  );
}
