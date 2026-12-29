import "server-only";

const MAX_SHOT = 700_000;

// Reads an uploaded screenshot. The browser has already shrunk it to a JPEG.
export async function readShot(file: FormDataEntryValue | null): Promise<Uint8Array | null | "bad"> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_SHOT) return "bad";
  const data = new Uint8Array(await file.arrayBuffer());
  return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff ? data : "bad"; // JPEG only
}
