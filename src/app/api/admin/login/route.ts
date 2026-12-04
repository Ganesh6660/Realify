import type { NextRequest } from "next/server";
import { ADMIN_COOKIE, adminConfigured, newSessionToken, passwordMatches } from "@/lib/admin-auth";
import { json, readJson, sameOrigin } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  if (!adminConfigured()) return json({ error: "Admin is not set up. Add ADMIN_PASSWORD and SESSION_SECRET." }, 503);
  const body = await readJson(request);
  if (!passwordMatches(body.password)) {
    // Slow down password guessing.
    await new Promise((resolve) => setTimeout(resolve, 800));
    return json({ error: "Wrong password." }, 401);
  }
  const token = newSessionToken();
  const response = json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, token.value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: token.maxAge,
  });
  return response;
}
