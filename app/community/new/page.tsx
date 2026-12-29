import type { Metadata } from "next";
import { createPost } from "@/app/actions/community";
import PostForm from "@/components/PostForm";
import { requireUser } from "@/lib/auth";
import { isTopic } from "@/lib/forms";

export const metadata: Metadata = { title: "New post" };

export default async function Page({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  await requireUser("/community/new");
  const { topic } = await searchParams;
  return <section className="band page"><div className="in slim"><h1>New post</h1><PostForm action={createPost} submit="Post" topic={isTopic(topic) ? topic : undefined} /></div></section>;
}
