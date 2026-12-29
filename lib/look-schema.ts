import { z } from "zod";
import { COLOURS, EXTRAS, FACES, HAIR_COLOURS, HAIRS, PATTERNS, SCENES, SHAPES, SKINS, SYMBOLS } from "./look";

const pick = (list: readonly unknown[]) => z.number().int().min(0).max(list.length - 1);
export const lookSchema = z.object({
  shape: pick(SHAPES), pattern: pick(PATTERNS), a: pick(COLOURS), b: pick(COLOURS), symbol: pick(SYMBOLS),
  skin: pick(SKINS), hair: pick(HAIRS), hairColour: pick(HAIR_COLOURS), face: pick(FACES), extra: pick(EXTRAS), scene: pick(SCENES),
});
