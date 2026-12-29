import { ogSize, shareImage } from "@/lib/og";

export const alt = "GameJab: eFootball Mobile cups";
export const size = ogSize;
export const contentType = "image/png";
export default function Image() { return shareImage("eFootball Mobile cups", "Live brackets, scores and highlights"); }
