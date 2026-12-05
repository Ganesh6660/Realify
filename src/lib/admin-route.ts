import "server-only";
import type { NextRequest } from "next/server";
import { isAdmin } from "./admin-auth";
import { json, sameOrigin } from "./http";

/** Checks an admin write request. Returns an error response, or null if it may go ahead. */
export async function guardAdminWrite(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  if (!(await isAdmin())) return json({ error: "Please sign in again." }, 401);
  return null;
}

/** Runs an admin action and turns thrown errors into a JSON error. */
export async function attempt(action: () => Promise<Response>) {
  try {
    return await action();
  } catch (error) {
    console.error(error);
    return json({ error: (error as Error).message || "Something went wrong." }, 500);
  }
}
