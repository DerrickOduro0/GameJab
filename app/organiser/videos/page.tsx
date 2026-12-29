import { addVideo, deleteVideo } from "@/app/actions/organiser";
import Organiser from "@/components/Organiser";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { requireOrganiser } from "@/lib/auth";
import { listVideos } from "@/lib/queries";

export default async function Page() {
  await requireOrganiser();
  const videos = await listVideos();
  return (
    <Organiser title="Highlights">
      <ActionForm action={addVideo} submit="Add video" reset className="card grid2">
        <Field label="Title"><input name="title" required maxLength={80} /></Field>
        <Field label="YouTube or TikTok link" hint="For TikTok, open the video in a browser and copy the full link with /video/ in it."><input name="url" type="url" required placeholder="https://" /></Field>
      </ActionForm>
      <div className="card"><h3>On the site</h3>{videos.length ? <ul className="people">{videos.map((v) => (
        <li key={v.id}><div><b>{v.title}</b><a href={v.url} target="_blank" rel="noopener">{v.url}</a></div><ActionButton action={deleteVideo.bind(null, v.id)} className="btn small line" confirm="Tap to remove">Remove</ActionButton></li>
      ))}</ul> : <p>No videos yet.</p>}</div>
    </Organiser>
  );
}
