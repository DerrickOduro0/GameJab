import type { Cup } from "./db/schema";

export const STATUS: Record<Cup["status"], string> = { draft: "Draft", open: "Sign-ups open", closed: "Sign-ups closed", live: "In play", finished: "Finished" };
