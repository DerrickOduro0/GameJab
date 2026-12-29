import type { FormState, Topic } from "@/lib/forms";
import { TOPICS } from "@/lib/forms";
import type { Pic } from "@/lib/pictures";
import PicturesInput from "./PicturesInput";
import { ActionForm, Field } from "./ui";

type Values = { topic: string; title: string; body: string; videoUrl: string; pics: Pic[] };
export default function PostForm({ action, submit, post, topic }: { action: (s: FormState, d: FormData) => Promise<FormState>; submit: string; post?: Values; topic?: Topic }) {
  return (
    <ActionForm action={action} submit={submit} className="card">
      <Field label="Topic"><select name="topic" defaultValue={post?.topic ?? topic ?? "chat"}>{Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Title"><input name="title" required minLength={4} maxLength={120} defaultValue={post?.title} /></Field>
      <Field label="What do you want to say?" hint="Leave out phone numbers and your User ID. Anyone can read this."><textarea name="body" rows={7} maxLength={5000} defaultValue={post?.body} /></Field>
      <PicturesInput had={post?.pics} />
      <Field label="Video link" hint="Optional. YouTube, or a full TikTok link with /video/ in it."><input name="videoUrl" type="url" placeholder="https://" defaultValue={post?.videoUrl} /></Field>
    </ActionForm>
  );
}
