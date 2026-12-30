// Makes a picture small before it leaves the phone: about 150 KB, with a tiny copy for the chat itself.
// Drawing it again also drops the hidden details phones save in photos, like where it was taken.
import { MAX_MOVING, MAX_STILL } from "./pictures";

export type Shrunk = { full: File; small: File | null; url: string; w: number; h: number };
export class PictureProblem extends Error {}

const draw = (image: ImageBitmap | HTMLCanvasElement, side: number) => {
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) });
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#000000"; pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = "high"; pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
};
// Which part of a picture to keep, as fractions of it.
export type Part = { x: number; y: number; w: number; h: number };
export async function cut(source: ImageBitmap, p: Part, ratio: number): Promise<Shrunk> {
  const w = Math.min(1600, Math.round(p.w * source.width)), h = Math.round(w / ratio);
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), pen = canvas.getContext("2d")!;
  pen.fillStyle = "#000"; pen.fillRect(0, 0, w, h); pen.imageSmoothingQuality = "high";
  pen.drawImage(source, p.x * source.width, p.y * source.height, p.w * source.width, p.h * source.height, 0, 0, w, h);
  return finish(canvas, true);
}
const blobOf = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, quality));
async function encode(canvas: HTMLCanvasElement, qualities: number[], aim: number) {
  let last: Blob | null = null;
  for (const q of qualities) {
    let blob = await blobOf(canvas, "image/webp", q);
    if (blob?.type !== "image/webp") blob = await blobOf(canvas, "image/jpeg", q); // iPhones can't write WebP
    if (!blob) break;
    last = blob;
    if (blob.size <= aim) break;
  }
  return last;
}
const file = (b: Blob, name: string) => new File([b], name, { type: b.type });

// `asIs` is for GIFs and stickers from the keyboard, which would stop moving if they were drawn again.
export async function shrink(source: Blob, asIs = false, wide = false): Promise<Shrunk> {
  const image = await createImageBitmap(source).catch(() => null);
  if (!image) throw new PictureProblem("That picture couldn't be read. Try another.");
  const { width: w, height: h } = image;
  if (source.type === "image/gif" || (asIs && source.type === "image/webp" && source.size <= MAX_STILL)) {
    if (source.size > MAX_MOVING) throw new PictureProblem("That GIF is too big. Try a shorter one.");
    return { full: file(source, "full"), small: null, url: URL.createObjectURL(source), w, h };
  }
  return finish(image, wide);
}
async function finish(image: ImageBitmap | HTMLCanvasElement, wide: boolean): Promise<Shrunk> {
  const { width: w, height: h } = image;
  let full: Blob | null = null;
  // Step down gently, so names and numbers in a squad screenshot stay readable.
  for (const [side, aim] of [...(wide ? [[1600, 390_000]] : []), [1280, 150_000], [1080, 250_000], [900, MAX_STILL]]) {
    full = await encode(draw(image, side), [0.8, 0.72, 0.64, 0.56], aim);
    if (full && full.size <= (wide ? MAX_STILL : 250_000)) break;
  }
  const small = await encode(draw(image, 480), [0.68, 0.55, 0.42], 22_000);
  if (!full || !small || full.size > MAX_STILL) throw new PictureProblem("That picture couldn't be read. Try another.");
  return { full: file(full, "full"), small: file(small, "small"), url: URL.createObjectURL(full), w, h };
}
