const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
export const SITE_URL = (host || "http://localhost:3000").replace(/\/$/, "");
export const INVITE_COOKIE = "gamejab_from"; // whose invite link brought this visitor
