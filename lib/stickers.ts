// The site's own stickers and the quick reactions. Saved by key, so the drawings can change later.
export const STICKERS = { goal: "GOAL!", gg: "GG", king: "The king", laugh: "Laughing", cool: "Too easy", shock: "No way", cry: "Crying", angry: "Angry", love: "Love it", sleep: "Boring", fire: "On fire", red: "Red card", rematch: "Rematch?", save: "What a save", luck: "Lucky", flag: "I want the flag" } as const;
export type StickerKey = keyof typeof STICKERS;
export const isSticker = (v: unknown): v is StickerKey => typeof v === "string" && Object.hasOwn(STICKERS, v);
export const REACTIONS = { love: "❤️", laugh: "😂", fire: "🔥", clap: "👏", wow: "😮", sad: "😢" } as const;
export type Reaction = keyof typeof REACTIONS;
export const isReaction = (v: unknown): v is Reaction => typeof v === "string" && Object.hasOwn(REACTIONS, v);
export type Reacted = { kind: Reaction; n: number; mine: boolean }[];
