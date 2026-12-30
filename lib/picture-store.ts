import "server-only";
import { and, asc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { isStaff, overLimit, type Me } from "./auth";
import { getDb } from "./db";
import { banners, cups, pictures } from "./db/schema";
import { getRules, rulesFrom } from "./queries";
import { dropFiles, hasFiles, putFile } from "./files";
import { MAX_MOVING, MAX_SMALL, MAX_STILL, MAX_VOICE, VOICE_SECONDS } from "./pictures";

// Pictures go to file storage. Until its key is set they're kept in the database, which has less room.
const ROOM = { files: 1_000_000_000, database: 150_000_000 };

export async function storage() {
  const files = hasFiles();
  const [{ n }] = await (await getDb()).select({ n: sql<number>`coalesce(sum(${pictures.size}), 0)::float8` }).from(pictures).where(eq(pictures.stored, files));
  const room = files ? ROOM.files : ROOM.database;
  return { files, used: n, room, part: n / room };
}

// Reads the kind and size from the picture itself, so nothing else can be passed off as one.
function look(d: Uint8Array): { type: string; w: number; h: number } | null {
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength), word = (i: number) => String.fromCharCode(...d.subarray(i, i + 4));
  if (d.length < 32) return null;
  if (word(0) === "GIF8") return { type: "image/gif", w: v.getUint16(6, true), h: v.getUint16(8, true) };
  if (word(0) === "RIFF" && word(8) === "WEBP") {
    const kind = word(12), type = "image/webp";
    if (kind === "VP8X") return { type, w: 1 + (v.getUint32(24, true) & 0xffffff), h: 1 + (v.getUint16(27, true) | (d[29] << 16)) };
    if (kind === "VP8 ") return { type, w: v.getUint16(26, true) & 0x3fff, h: v.getUint16(28, true) & 0x3fff };
    if (kind === "VP8L") { const b = v.getUint32(21, true); return { type, w: (b & 0x3fff) + 1, h: ((b >>> 14) & 0x3fff) + 1 }; }
    return null;
  }
  if (d[0] === 0xff && d[1] === 0xd8) for (let i = 2; i + 9 < d.length && d[i] === 0xff; i += 2 + v.getUint16(i + 2)) {
    const m = d[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: "image/jpeg", w: v.getUint16(i + 7), h: v.getUint16(i + 5) };
  }
  return null;
}
async function read(f: FormDataEntryValue | null, max: number, side: number) {
  if (!(f instanceof File) || !f.size || f.size > max) return null;
  const data = new Uint8Array(await f.arrayBuffer()), is = look(data);
  return is && is.w > 0 && is.h > 0 && Math.max(is.w, is.h) <= side ? { data, ...is } : null;
}

// Checks and keeps the pictures in a form. They belong to nothing until the message or post takes them,
// and anything left over is cleared within a few hours.
export async function keepPictures(me: Me, form: FormData, max: number): Promise<{ ids: number[] } | { problem: string }> {
  const fulls = form.getAll("full").filter((f) => f instanceof File && f.size > 0), smalls = form.getAll("small");
  if (!fulls.length) return { ids: [] };
  if (fulls.length > max) return { problem: `Up to ${max} pictures.` };
  const ready = [];
  for (const [i, f] of fulls.entries()) {
    const full = await read(f, MAX_MOVING, 4096);
    if (!full || (full.type !== "image/gif" && full.data.length > MAX_STILL)) return { problem: "That picture didn't work. Try another." };
    const small = await read(smalls[i] ?? null, MAX_SMALL, 640);
    ready.push({ full, small });
  }
  const s = await storage();
  if (s.part >= 0.9) return { problem: "There's no room for new pictures right now. Send it without one." };
  const DAILY = (await getRules()).pictures;
  if (!isStaff(me) && !DAILY) return { problem: "Pictures are switched off for now." };
  if (!isStaff(me)) for (let i = 0; i < ready.length; i++) if (await overLimit(`pictures:${me.id}`, DAILY, 1440)) return { problem: `That's ${DAILY} pictures today. Try again tomorrow.` };
  const db = await getDb(), ids: number[] = [];
  for (const { full, small } of ready) {
    const name = randomUUID(), about = { name, userId: me.id, type: full.type, w: full.w, h: full.h, size: full.data.length + (small?.data.length ?? 0), hasSmall: small !== null, smallType: small?.type ?? null };
    let stored = false;
    if (s.files) try {
      await putFile(name, full.data, full.type);
      if (small) await putFile(`${name}-s`, small.data, small.type);
      stored = true;
    } catch (error) { console.error("File storage failed, keeping the picture in the database:", error); }
    const [row] = await db.insert(pictures).values({ ...about, stored, full: stored ? null : full.data, small: stored ? null : (small?.data ?? null) }).returning({ id: pictures.id });
    ids.push(row.id);
  }
  return { ids };
}

// The same for a voice note. The kind is read from the sound itself.
export async function keepVoice(me: Me, form: FormData): Promise<{ id: number } | { problem: string }> {
  const f = form.get("voice"), wrong = { problem: "That voice note didn't work. Try again." };
  if (!(f instanceof File) || f.size < 200 || f.size > MAX_VOICE) return wrong;
  const data = new Uint8Array(await f.arrayBuffer()), word = (i: number) => String.fromCharCode(...data.subarray(i, i + 4));
  const type = word(4) === "ftyp" ? "audio/mp4" : word(0) === "OggS" ? "audio/ogg" : data[0] === 0x1a && data[1] === 0x45 && data[2] === 0xdf && data[3] === 0xa3 ? "audio/webm" : null;
  if (!type) return wrong;
  const s = await storage();
  if (s.part >= 0.9) return { problem: "There's no room for voice notes right now. Write it instead." };
  const { voices } = await getRules();
  if (!isStaff(me)) {
    if (!voices) return { problem: "Voice notes are switched off for now." };
    if (await overLimit(`voices:${me.id}`, voices, 1440)) return { problem: `That's ${voices} voice notes today. Try again tomorrow.` };
  }
  const seconds = Math.min(VOICE_SECONDS, Math.max(1, Math.round(Number(form.get("seconds")) || 1))), sent = String(form.get("wave") ?? ""), wave = /^\d{36}$/.test(sent) ? sent : "3".repeat(36);
  const name = randomUUID();
  let stored = false;
  if (s.files) try { await putFile(name, data, type); stored = true; } catch (error) { console.error("File storage failed, keeping the voice note in the database:", error); }
  const [row] = await (await getDb()).insert(pictures).values({ name, userId: me.id, type, w: 0, h: 0, size: data.length, hasSmall: false, seconds, wave, stored, full: stored ? null : data }).returning({ id: pictures.id });
  return { id: row.id };
}

// Clears chat pictures and voice notes after the time the organiser chose, and ones nothing uses any more, then moves waiting ones into file storage.
export async function tidyPictures() {
  const db = await getDb(), { chatDays } = await rulesFrom(db), ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
  const old = await db.select({ id: pictures.id, name: pictures.name, stored: pictures.stored, hasSmall: pictures.hasSmall }).from(pictures)
    .where(or(and(isNull(pictures.commentId), isNull(pictures.postId), lt(pictures.createdAt, ago(3)), sql`not exists (select 1 from ${banners} where ${banners.pictureId} = ${pictures.id})`, sql`not exists (select 1 from ${cups} where ${cups.pictureId} = ${pictures.id})`), and(isNotNull(pictures.commentId), lt(pictures.createdAt, ago(chatDays * 24))))).limit(100);
  const gone = old.filter((p) => !p.stored || hasFiles());
  if (gone.length) {
    await dropFiles(gone.filter((p) => p.stored).flatMap((p) => (p.hasSmall ? [p.name, `${p.name}-s`] : [p.name])));
    await db.delete(pictures).where(inArray(pictures.id, gone.map((p) => p.id)));
  }
  if (!hasFiles()) return;
  for (const p of await db.select().from(pictures).where(eq(pictures.stored, false)).orderBy(asc(pictures.id)).limit(5)) {
    if (!p.full) continue;
    await putFile(p.name, p.full, p.type);
    if (p.small) await putFile(`${p.name}-s`, p.small, p.smallType!);
    await db.update(pictures).set({ stored: true, full: null, small: null }).where(eq(pictures.id, p.id));
  }
}
