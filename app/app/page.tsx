import type { Metadata } from "next";
import { InstallHelp } from "@/components/Install";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Get the app", description: "Put GameJab on your iPhone or Android in three taps." };

export default function Page() {
  return <section className="band page"><div className="in slim getpage"><h1>Get the app</h1><p>It takes three taps, it&apos;s free, and it doesn&apos;t come from an app store.</p><InstallHelp url={SITE_URL} /></div></section>;
}
