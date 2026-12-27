import { NextResponse, type NextRequest } from "next/server";
import { sendEmail } from "@/lib/send-email";
import { countActiveMonthly, fetchBalanceTransactions, fetchCharges, fetchPayouts } from "@/lib/stripe-report";
import { loadCharges, monthRange, previousMonthRange, renderEmail, showNames, summarize } from "@/lib/treasurer-report";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const REQUIRED = ["STRIPE_REPORT_KEY", "RESEND_API_KEY", "REPORT_FROM", "REPORT_TO"];

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length) {
    return NextResponse.json({ error: "Not configured", missing }, { status: 503 });
  }

  const params = request.nextUrl.searchParams;
  const month = params.get("month");
  const match = month?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (month !== null && !match) {
    return NextResponse.json({ error: "month must be YYYY-MM" }, { status: 400 });
  }
  const range = match ? monthRange(Number(match[1]), Number(match[2])) : previousMonthRange(new Date());

  const names = showNames(process.env.REPORT_SHOW_NAMES);

  try {
    const [transactions, payouts, active, { charges, unavailable }] = await Promise.all([
      fetchBalanceTransactions(range),
      fetchPayouts(range),
      countActiveMonthly(),
      loadCharges(names, () => fetchCharges(range)),
    ]);
    const summary = {
      label: range.label,
      ...summarize(transactions, payouts, active, charges),
      ...(unavailable ? { contributionsUnavailable: true } : {}),
    };
    const email = renderEmail(summary);

    if (params.get("dry") === "1") {
      return NextResponse.json({
        sent: false,
        month: range.month,
        showNames: names,
        contributionsAvailable: charges !== undefined,
        summary,
        email,
      });
    }

    // Vercel can fire one scheduled run twice. The key stops a second email for 24 hours.
    // A manual ?month= resend goes without it.
    await sendEmail(email, match ? undefined : `treasurer-report-${range.month}`);
    return NextResponse.json({ sent: true, month: range.month });
  } catch (e) {
    const error = e instanceof Error ? e.message : "unknown error";
    console.error("treasurer report failed:", error);
    return NextResponse.json({ error }, { status: 502 });
  }
}
