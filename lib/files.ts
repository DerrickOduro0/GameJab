import "server-only";
// Supabase file storage. It switches on by itself once SUPABASE_SECRET_KEY is set; the address comes from DATABASE_URL.
const BUCKET = "pictures";
function where() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!key) return null;
  const project = /\/\/postgres\.([a-z0-9]+):/.exec(process.env.DATABASE_URL ?? "")?.[1] ?? /@db\.([a-z0-9]+)\.supabase\.co/.exec(process.env.DATABASE_URL ?? "")?.[1];
  const base = process.env.SUPABASE_URL?.replace(/\/$/, "") ?? (project && `https://${project}.supabase.co`);
  return base ? { base: `${base}/storage/v1`, headers: { apikey: key, Authorization: `Bearer ${key}` } } : null;
}
export const hasFiles = () => where() !== null;
const call = (path: string, init: RequestInit = {}) => { const w = where()!; return fetch(`${w.base}${path}`, { ...init, headers: { ...w.headers, ...init.headers }, cache: "no-store", signal: AbortSignal.timeout(12_000) }); };

export async function putFile(name: string, data: Uint8Array, type: string) {
  const send = () => call(`/object/${BUCKET}/${name}`, { method: "POST", headers: { "Content-Type": type, "x-upsert": "true" }, body: new Uint8Array(data) });
  let r = await send();
  if (!r.ok && /bucket/i.test(await r.text())) { // the first picture ever makes its own private folder
    await call("/bucket", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
    r = await send();
  }
  if (!r.ok) throw new Error(`File storage said ${r.status}`);
}
export const getFile = async (name: string) => { const r = await call(`/object/${BUCKET}/${name}`); return r.ok ? r.body : null; };
export async function dropFiles(names: string[]) {
  if (!names.length) return;
  const r = await call(`/object/${BUCKET}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: names }) });
  if (!r.ok) throw new Error(`File storage said ${r.status}`);
}
