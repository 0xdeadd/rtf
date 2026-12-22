import { isAdmin } from "@/lib/auth";
import { applyPlan, fail } from "@/lib/photo-apply";
import { validateApply } from "@/lib/photo-plan";

export async function POST(request: Request) {
  if (!(await isAdmin())) return fail("Unauthorized", 401);
  const body = await request.json().catch(() => null);
  if (!body) return fail("Invalid JSON", 400);
  const plan = validateApply(body);
  if ("error" in plan) return fail(plan.error, 400);
  return applyPlan(plan);
}
