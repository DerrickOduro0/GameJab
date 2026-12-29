// What the app and the server agree on about pictures.
export type Pic = { id: number; w: number; h: number; moves: boolean };
export const MAX_STILL = 420_000, MAX_MOVING = 1_000_000, MAX_SMALL = 70_000, POST_PICTURES = 4, CHAT_DAYS = 30;
export const picUrl = (id: number, small = false) => `/api/pictures/${id}${small ? "?s" : ""}`;
