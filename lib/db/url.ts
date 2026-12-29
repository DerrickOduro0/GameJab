// Supabase's "session" link (port 5432) allows only 15 connections, which a serverless site uses up at once.
// The same address on port 6543 shares connections properly, so the site always uses that one, encrypted.
export function liveUrl(url: string): string {
  if (!/\.pooler\.supabase\.com[:/]/.test(url)) return url;
  const shared = url.trim().replace(/(\.pooler\.supabase\.com)(?::\d+)?(?=\/|$)/, "$1:6543");
  return /[?&]sslmode=/.test(shared) ? shared : `${shared}${shared.includes("?") ? "&" : "?"}sslmode=no-verify`;
}
