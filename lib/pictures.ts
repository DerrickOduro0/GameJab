// What the app and the server agree on about pictures.
export type Pic = { id: number; w: number; h: number; moves: boolean };
export const MAX_STILL = 420_000, MAX_MOVING = 1_000_000, MAX_SMALL = 70_000, POST_PICTURES = 4;
export const MAX_VOICE = 1_500_000, VOICE_SECONDS = 120; // two minutes is about 700 KB
export const picUrl = (id: number, small = false) => `/api/pictures/${id}${small ? "?s" : ""}`;
