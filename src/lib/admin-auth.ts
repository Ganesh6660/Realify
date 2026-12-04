import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "realify_admin";
const SESSION_HOURS = 8;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters).");
  return value;
}

function sign(expires: number) {
  return createHmac("sha256", secret()).update(`admin:${expires}`).digest("hex");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.SESSION_SECRET);
}

export function passwordMatches(input: unknown) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof input !== "string") return false;
  // Compare fixed-length digests so the check takes the same time for any input.
  const digest = (value: string) => createHmac("sha256", "realify-password").update(value).digest("hex");
  return safeEqual(digest(input), digest(expected));
}

export function newSessionToken(now = Date.now()) {
  const expires = now + SESSION_HOURS * 3600 * 1000;
  return { value: `${expires}.${sign(expires)}`, maxAge: SESSION_HOURS * 3600 };
}

export function tokenValid(token: string | undefined, now = Date.now()) {
  if (!token || !adminConfigured()) return false;
  const [expiresText, signature] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires < now || !signature) return false;
  return safeEqual(signature, sign(expires));
}

export async function isAdmin() {
  return tokenValid((await cookies()).get(ADMIN_COOKIE)?.value);
}
