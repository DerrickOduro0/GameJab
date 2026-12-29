import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, SCRYPT, (error, key) => (error ? reject(error) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}:${(await derive(password, salt)).toString("base64")}`;
}

// With no stored hash it still does the work, so timing doesn't reveal which usernames exist.
export async function checkPassword(password: string, stored: string | undefined) {
  const [salt, key] = (stored ?? `${"A".repeat(22)}==:${"A".repeat(43)}=`).split(":").map((x) => Buffer.from(x, "base64"));
  const same = timingSafeEqual(await derive(password, salt), key);
  return same && stored !== undefined;
}
