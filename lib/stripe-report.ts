import "server-only";
import type { BalanceTransaction, MonthRange, Payout } from "./treasurer-report.ts";

// Read only Stripe calls for the treasurer report. Customers are never expanded or read,
// and each response is cut down to the fields below before it leaves this file.

type Item = { id: string };
type Page<T> = { data: T[]; has_more: boolean };

async function listAll<T extends Item>(path: string, params: Record<string, string>): Promise<T[]> {
  const key = process.env.STRIPE_REPORT_KEY;
  if (!key) throw new Error("STRIPE_REPORT_KEY is not set");

  const all: T[] = [];
  const query = new URLSearchParams({ ...params, limit: "100" });
  for (;;) {
    const res = await fetch(`https://api.stripe.com/v1/${path}?${query}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) {
      throw new Error(`Stripe ${path} failed (${res.status}): ${body?.error?.message ?? "no error message"}`);
    }
    const page = body as Page<T>;
    all.push(...page.data);
    if (!page.has_more || !page.data.length) return all;
    query.set("starting_after", page.data[page.data.length - 1].id);
  }
}

export async function fetchBalanceTransactions(range: MonthRange): Promise<BalanceTransaction[]> {
  const rows = await listAll<Item & BalanceTransaction>("balance_transactions", {
    "created[gte]": String(range.start),
    "created[lt]": String(range.end),
  });
  return rows.map(({ type, reporting_category, amount, fee, net }) => ({ type, reporting_category, amount, fee, net }));
}

export async function fetchPayouts(range: MonthRange): Promise<Payout[]> {
  const rows = await listAll<Item & Payout>("payouts", {
    "arrival_date[gte]": String(range.payoutStart),
    "arrival_date[lt]": String(range.payoutEnd),
  });
  return rows.map(({ arrival_date, amount, status }) => ({ arrival_date, amount, status }));
}

export async function countActiveMonthly(): Promise<number> {
  return (await listAll<Item>("subscriptions", { status: "active" })).length;
}
