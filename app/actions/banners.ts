"use server";
import { and, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCupStaff } from "@/lib/auth";
import { FOCUS, GOES, PLACES, SLIDES } from "@/lib/banner";
import { getDb } from "@/lib/db";
import { banners, cups } from "@/lib/db/schema";
import { done, fail, fields, firstError, type FormState } from "@/lib/forms";
import { keepPictures } from "@/lib/picture-store";

const refresh = () => revalidatePath("/", "layout");
const short = (what: string, max: number) => z.string().trim().max(max, `Keep the ${what} under ${max + 1} characters.`).default("");
const form = z.object({
  place: z.enum(PLACES.map(([v]) => v)), focus: z.enum(FOCUS.map(([v]) => v)),
  title: short("heading", 40), body: short("line under it", 110), label: short("button", 24),
  goes: z.enum(GOES.map(([v]) => v)).default(""), link: z.string().trim().max(300).default(""),
});
const web = (v: string) => { try { return new URL(v).protocol === "https:"; } catch { return false; } };

// Adds a banner, or changes one when `id` is given. A new picture takes the old one's place.
export async function saveBanner(id: number | null, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireCupStaff();
  const f = form.safeParse(fields(data));
  if (!f.success) return firstError(f.error);
  const { place, focus, title, body, goes, link } = f.data, own = place === "first" || place === "last";
  if (own && goes === "own" && !web(link)) return fail("Paste the full link for the button, starting with https://");
  const href = own ? (goes === "own" ? link : goes) : "";
  const values = { place, focus, title: own ? title : "", body: own ? body : "", href, label: href ? f.data.label || "See more" : "" };
  const db = await getDb();
  const [old] = id ? await db.select().from(banners).where(eq(banners.id, id)) : [];
  if (id && !old) return fail("That picture was already removed.");
  if (!old && (await db.select({ n: count() }).from(banners))[0].n >= SLIDES) return fail(`Up to ${SLIDES} pictures. Remove one first.`);
  const kept = await keepPictures(me, data, 1);
  if ("problem" in kept) return fail(kept.problem);
  const pictureId = kept.ids[0] ?? old?.pictureId;
  if (!pictureId) return fail("Choose a picture first.");
  if (old) await db.update(banners).set({ ...values, pictureId }).where(eq(banners.id, old.id));
  else await db.insert(banners).values({ ...values, pictureId });
  refresh();
  return done(old ? "Saved." : "It's on the home page.");
}

export async function showBanner(id: number, shown: boolean): Promise<FormState> {
  await requireCupStaff();
  await (await getDb()).update(banners).set({ shown }).where(and(eq(banners.id, id), ne(banners.shown, shown)));
  refresh();
  return done(shown ? "Showing." : "Hidden.");
}

// The picture itself is cleared a few hours later, with the other unused ones.
export async function deleteBanner(id: number): Promise<FormState> {
  await requireCupStaff();
  await (await getDb()).delete(banners).where(eq(banners.id, id));
  refresh();
  return done("Removed.");
}

export async function setCupPicture(cupId: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireCupStaff();
  const focus = FOCUS.find(([v]) => v === data.get("focus"))?.[0] ?? "center";
  const db = await getDb(), [cup] = await db.select({ pictureId: cups.pictureId }).from(cups).where(eq(cups.id, cupId));
  if (!cup) return fail("That cup is gone.");
  const kept = await keepPictures(me, data, 1);
  if ("problem" in kept) return fail(kept.problem);
  const pictureId = kept.ids[0] ?? cup.pictureId;
  if (!pictureId) return fail("Choose a picture first.");
  await db.update(cups).set({ pictureId, pictureFocus: focus }).where(eq(cups.id, cupId));
  refresh();
  return done("Saved.");
}

export async function clearCupPicture(cupId: number): Promise<FormState> {
  await requireCupStaff();
  await (await getDb()).update(cups).set({ pictureId: null }).where(eq(cups.id, cupId));
  refresh();
  return done("The trophy is back.");
}
