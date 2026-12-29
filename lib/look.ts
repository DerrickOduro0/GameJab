import { z } from "zod";

// Every choice a player can make about how they look. Order matters: saved looks store positions in these lists.
export const COLOURS = ["#e8433f", "#ff9640", "#ffc53d", "#3ddc97", "#12813f", "#5cc4ff", "#2456d6", "#1b2350", "#7a3fd1", "#ff7ac0", "#7b1e3a", "#f6f3fb", "#9aa3b5", "#17131f"];
export const COLOUR_NAMES = ["Red", "Orange", "Gold", "Mint", "Green", "Sky", "Blue", "Navy", "Purple", "Pink", "Claret", "White", "Silver", "Black"];
export const SHAPES = ["Shield", "Round", "Pointed", "Square", "Hexagon"];
export const PATTERNS = ["Plain", "Halves", "Stripes", "Hoops", "Sash", "Chevron", "Quarters", "Cross"];
export const SYMBOLS = ["Letter", "Star", "Crown", "Bolt", "Flame", "Ball", "Mountain", "Palm"];
export const SKINS = ["#5b3421", "#7a4a2e", "#a06a43", "#c68d63", "#e3b088", "#f3cfb0"];
export const HAIRS = ["Fade", "Short", "Afro", "Curls", "Locs", "Long", "Bun", "Headscarf", "Shaved"];
export const HAIR_COLOURS = ["#17120f", "#4a2c1c", "#8a5a33", "#d9a857", "#b5482a", "#c9c9d2", "#ff5d47", "#5cc4ff"];
export const HAIR_COLOUR_NAMES = ["Black", "Dark brown", "Brown", "Blonde", "Ginger", "Silver", "Coral", "Sky"];
export const FACES = ["Clean", "Stubble", "Beard", "Moustache"];
export const EXTRAS = ["None", "Headband", "Glasses", "Captain"];
export const SCENES = ["Sunset stadium", "Night match", "Tactics board", "Street court", "Beach", "Snow", "Team colours", "Champion"];
export const CHAMPION = 7; // only for players who have won a cup

const pick = (list: readonly unknown[]) => z.number().int().min(0).max(list.length - 1);
export const lookSchema = z.object({
  shape: pick(SHAPES), pattern: pick(PATTERNS), a: pick(COLOURS), b: pick(COLOURS), symbol: pick(SYMBOLS),
  skin: pick(SKINS), hair: pick(HAIRS), hairColour: pick(HAIR_COLOURS), face: pick(FACES), extra: pick(EXTRAS), scene: pick(SCENES),
});
export type Look = z.infer<typeof lookSchema>;

export const hash = (text: string) => [...text.toLowerCase()].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

const KITS = [[0, 11], [3, 13], [2, 7], [5, 7], [9, 10], [11, 0], [1, 7], [4, 11], [0, 13], [10, 5], [6, 11], [8, 2]];
// Until someone chooses, their look comes from their name, so nobody is ever blank.
export function defaultLook(name: string): Look {
  const n = hash(name), at = (shift: number, size: number) => (n >>> shift) % size;
  const [a, b] = KITS[at(0, KITS.length)];
  return { shape: 0, pattern: 1 + at(8, 7), a, b, symbol: 0, skin: at(3, 5), hair: at(6, 6), hairColour: at(12, 3), face: at(15, 2), extra: 0, scene: at(18, 7) };
}
export const lookOf = (name: string, look?: Look | null) => look ?? defaultLook(name);
