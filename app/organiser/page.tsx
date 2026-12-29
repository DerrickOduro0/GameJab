import type { Metadata } from "next";
import Organiser from "@/components/Organiser";

export const metadata: Metadata = { title: "Organiser | GameJab", robots: { index: false } };

export default function Page() {
  return <main><Organiser /></main>;
}
