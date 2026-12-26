import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { config } from "./config";

const COOKIE = "sena_owner";

function sign(value: string) {
  return createHmac("sha256", config.sessionSecret).update(value).digest("hex");
}

export function credentialsMatch(username: string, password: string) {
  if (!config.sessionSecret || !config.ownerPassword) return false;
  const userOk = username.length === config.ownerUsername.length &&
    timingSafeEqual(Buffer.from(username), Buffer.from(config.ownerUsername));
  const passBuf = Buffer.from(password);
  const expected = Buffer.from(config.ownerPassword);
  const passOk = passBuf.length === expected.length && timingSafeEqual(passBuf, expected);
  return userOk && passOk;
}

export function sessionValue() {
  const payload = `owner:${Date.now()}`;
  return `${payload}.${sign(payload)}`;
}

export function sessionValid(raw: string | undefined) {
  if (!config.sessionSecret || !raw || !raw.includes(".")) return false;
  const idx = raw.lastIndexOf(".");
  const payload = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  const expected = sign(payload);
  if (sig.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) && payload.startsWith("owner:");
}

export async function requireOwner() {
  const jar = await cookies();
  return sessionValid(jar.get(COOKIE)?.value);
}

export { COOKIE };
