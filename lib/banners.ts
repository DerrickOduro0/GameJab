import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from "./db";
import { banners } from "./db/schema";

export const listBanners = async () => (await getDb()).select().from(banners).orderBy(asc(banners.id));
export type Banner = Awaited<ReturnType<typeof listBanners>>[number];
