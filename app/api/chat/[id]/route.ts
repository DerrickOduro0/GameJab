import { readChat } from "@/lib/chat";

export const dynamic = "force-dynamic";

// The latest messages from a stream's YouTube chat. The answer is the same for everyone, so Vercel may share it for a few seconds.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]{11}$/.test(id)) return new Response("Not found", { status: 404 });
  return Response.json(await readChat(id), { headers: { "Cache-Control": "public, max-age=0, s-maxage=4, stale-while-revalidate=6" } });
}
