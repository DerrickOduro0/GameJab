import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };
const PARTS = [
  ["What we keep", "Your username, a scrambled copy of your password, your in-game username, anything you write in your bio, your posts, comments, votes and reactions, and your cup entries and results. Your WhatsApp number too, if you choose to add it."],
  ["Who sees what", "Your username, in-game username, bio, posts, comments and results are public. Your WhatsApp number is shown only to the main organiser, to run cups. Your password can't be read by anyone."],
  ["What we never ask for", "Your KONAMI ID, your eFootball User ID, or any password other than the one you make here."],
  ["Cookies", "One cookie keeps you signed in. We don't use advertising or tracking cookies. YouTube and TikTok videos load from those companies when a video plays, under their own privacy rules."],
  ["Live chat", "On a live stream we show the messages and names from its public YouTube chat, using YouTube's API Services. They're cleared within a day or so. Google's privacy policy covers YouTube: policies.google.com/privacy."],
  ["Connection addresses", "We briefly count sign-in and sign-up attempts by internet address, to stop abuse. The count is cleared within a few days."],
  ["Score screenshots", "The screenshots sent with scores can only be opened by the two players and the organisers. They're deleted after two weeks. Crop out anything private first."],
  ["Pictures", "Pictures in posts and chats can be seen by anyone. We remove hidden details like where a photo was taken before it's sent. Chat pictures are deleted after a while (usually 30 days), and pictures in posts stay until you delete the post."],
  ["Voice notes", "Anyone who can read a chat can play its voice notes. Your microphone is only on while you're recording. Voice notes are deleted after a while, like chat pictures (usually 30 days)."],
  ["Phone alerts", "If you turn them on, we keep the address your browser gives us for that device, and send alerts through your browser maker's service. Turning alerts off or signing out deletes it."],
  ["Leaving", "You can delete your account in Settings at any time. That removes your profile, posts, comments and number. Results from cups you played stay under your in-game username."],
];

export default function Page() {
  return <section className="band page"><div className="in slim"><h1>Privacy</h1><ol className="how">{PARTS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol></div></section>;
}
