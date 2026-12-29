import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { editPost } from "@/app/actions/community";
import PostForm from "@/components/PostForm";
import { requireUser } from "@/lib/auth";
import { getPost } from "@/lib/community";

export const metadata: Metadata = { title: "Edit post" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const id = Number((await params).id);
  const post = Number.isInteger(id) && id > 0 && id < 2_147_483_648 ? await getPost(id) : null;
  if (!post || post.authorId !== me.id || post.removedAt || post.locked) notFound();
  return <section className="band page"><div className="in slim"><h1>Edit post</h1><PostForm action={editPost.bind(null, id)} submit="Save changes" post={post} /></div></section>;
}
