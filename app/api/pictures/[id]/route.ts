import { eq } from "drizzle-orm";
import { getMe, isStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { banners, comments, pictures, posts } from "@/lib/db/schema";
import { getFile } from "@/lib/files";
import { shotId } from "@/lib/shot-access";

// Anyone who can read the message or post can open its picture. Banner pictures are open to everyone. Once it's removed or hidden, only the team can.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = shotId((await params).id), small = new URL(req.url).searchParams.has("s");
  const none = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!id) return none();
  const [p] = await (await getDb()).select({ name: pictures.name, type: pictures.type, smallType: pictures.smallType, hasSmall: pictures.hasSmall, stored: pictures.stored, data: small ? pictures.small : pictures.full, whole: pictures.full, banner: banners.shown, commentId: pictures.commentId, postId: pictures.postId, a: comments.removedAt, b: posts.removedAt })
    .from(pictures).leftJoin(banners, eq(banners.pictureId, pictures.id)).leftJoin(comments, eq(comments.id, pictures.commentId)).leftJoin(posts, eq(posts.id, pictures.postId)).where(eq(pictures.id, id));
  if (!p || (!p.commentId && !p.postId && p.banner === null)) return none();
  const removed = p.a !== null || p.b !== null || p.banner === false;
  if (removed && !isStaff(await getMe())) return none();
  const tiny = small && p.hasSmall;
  const body = p.stored ? await getFile(tiny ? `${p.name}-s` : p.name).catch(() => null) : tiny ? p.data : p.whole;
  if (!body) return none();
  return new Response(body instanceof Uint8Array ? new Uint8Array(body) : body, { headers: { "Content-Type": tiny ? p.smallType! : p.type, "Cache-Control": removed ? "no-store" : "private, max-age=2592000, immutable", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" } });
}
