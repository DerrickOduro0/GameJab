import type { Cup } from "./db/schema";

export const STATUS: Record<Cup["status"], string> = { draft: "Draft", open: "Sign-ups open", closed: "Sign-ups closed", live: "In play", finished: "Finished" };

// The start time has passed, but the draw hasn't been made.
export const isOverdue = (cup: Pick<Cup, "status" | "startsAt">) => (cup.status === "open" || cup.status === "closed") && cup.startsAt !== null && cup.startsAt < new Date();
