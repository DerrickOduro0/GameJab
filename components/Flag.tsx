import { getHolder } from "@/lib/flag";

// The flag itself. The small one is a mark beside the holder's name.
export function FlagArt({ size = 120 }: { size?: number }) {
  return (
    <svg className="flagart" width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <path d="M22 8a5 5 0 0 1 5 5v101h-9V13a5 5 0 0 1 4-5z" fill="#e9e4f5" /><path d="M23 14v100h4V13z" fill="#9a90b8" />
      <path d="M27 18c18-9 32 7 50 1 9-3 18-4 27 0v46c-9-4-18-3-27 0-18 6-32-10-50-1z" fill="#ffd60a" /><path d="M54 16c8 2 15 5 23 3v46c-8 2-15-1-23-4z" fill="#000" opacity=".12" />
      <path d="M66 28l4.300 9 9.800 1.200-7.200 6.800 1.900 9.700-8.800-4.800-8.700 4.800 1.800-9.700-7.200-6.800 9.800-1.200z" fill="#251848" />
    </svg>
  );
}
export default async function FlagMark({ username }: { username: string | null | undefined }) {
  if (!username || (await getHolder())?.username !== username) return null;
  return <svg className="flagmark" viewBox="0 0 24 24" role="img" aria-label="Holds the flag"><path d="M5 2h2.500v20H5z" fill="#cfc7e6" /><path d="M7.500 3.500c4-2 7 1.500 11 .3L21 3v10l-2.500.8c-4 1.200-7-2.300-11-.3z" fill="#ffd60a" /></svg>;
}
