import type { NextRequest } from "next/server";
import { ADMIN_COOKIE } from "@/lib/admin-auth";
import { json, sameOrigin } from "@/lib/http";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  const response = json({ ok: true });
  response.cookies.delete(ADMIN_COOKIE);
  return response;
}
