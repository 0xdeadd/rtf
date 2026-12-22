import { isAdmin } from "@/lib/auth";
import { fail, restoreSnapshot } from "@/lib/photo-apply";
import { validateSnapshot } from "@/lib/photo-plan";

export async function POST(request: Request) {
  if (!(await isAdmin())) return fail("Unauthorized", 401);
  const body = await request.json().catch(() => null);
  if (!body) return fail("Invalid JSON", 400);
  const snapshot = validateSnapshot(body.previous);
  if ("error" in snapshot) return fail(snapshot.error, 400);
  return restoreSnapshot(snapshot);
}
