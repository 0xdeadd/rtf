// Pure logic for the monthly treasurer report. No network, totals only.
// Never add contributor names, emails, card details or per person lines.

const ZONE = "America/New_York";

export type BalanceTransaction = {
  type: string;
  reporting_category?: string;
  amount: number;
  fee: number;
  net: number;
};

export type Payout = { arrival_date: number; amount: number; status: string };

export type MonthRange = {
  /** Unix seconds, America/New_York month boundaries. End is exclusive. */
  start: number;
  end: number;
  /** Unix seconds, UTC boundaries: Stripe stamps a payout arrival date at 00:00 UTC. */
  payoutStart: number;
  payoutEnd: number;
  /** YYYY-MM */
  month: string;
  label: string;
};

export type Summary = {
  contributionCount: number;
  grossCents: number;
  feeCents: number;
  refundCount: number;
  /** Positive means money taken back. */
  refundCents: number;
  /** Anything else that moved the balance (rare). Signed. */
  otherCents: number;
  netCents: number;
  payouts: Payout[];
  payoutTotalCents: number;
  activeMonthlyCount: number;
  hasActivity: boolean;
};

const zoneParts = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

function wallClock(at: Date): Record<string, number> {
  return Object.fromEntries(zoneParts.formatToParts(at).map((p) => [p.type, Number(p.value)]));
}

/** Unix seconds of 00:00 Eastern on the 1st. monthIndex is zero based and may overflow. */
function easternMonthStart(year: number, monthIndex: number): number {
  const utc = Date.UTC(year, monthIndex, 1);
  const w = wallClock(new Date(utc));
  const offset = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - utc;
  return (utc - offset) / 1000;
}

/** month is 1 to 12. */
export function monthRange(year: number, month: number): MonthRange {
  const first = new Date(Date.UTC(year, month - 1, 1));
  return {
    start: easternMonthStart(year, month - 1),
    end: easternMonthStart(year, month),
    payoutStart: first.getTime() / 1000,
    payoutEnd: Date.UTC(year, month, 1) / 1000,
    month: first.toISOString().slice(0, 7),
    label: first.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" }),
  };
}

export function previousMonthRange(now: Date): MonthRange {
  const { year, month } = wallClock(now);
  return month === 1 ? monthRange(year - 1, 12) : monthRange(year, month - 1);
}

const CONTRIBUTION_TYPES = new Set(["charge", "payment"]);
// Money taken back: each negative one of these counts as a refund or dispute.
const REFUND_TYPES = new Set(["refund", "payment_refund", "payment_failure_refund", "payment_reversal"]);
// Payouts move money to the bank; they are listed separately, not subtracted from net.
const PAYOUT_TYPES = new Set(["payout", "payout_cancel", "payout_failure"]);

export function summarize(
  balanceTransactions: BalanceTransaction[],
  payouts: Payout[],
  activeMonthlyCount: number,
): Summary {
  let contributionCount = 0;
  let grossCents = 0;
  let feeCents = 0;
  let refundCount = 0;
  let refundCents = 0;
  let netCents = 0;
  let activity = 0;

  for (const t of balanceTransactions) {
    if (PAYOUT_TYPES.has(t.type)) continue;
    activity++;
    netCents += t.net;

    const dispute =
      t.type === "adjustment" && (t.reporting_category === "dispute" || t.reporting_category === "dispute_reversal");

    if (CONTRIBUTION_TYPES.has(t.type)) {
      contributionCount++;
      grossCents += t.amount;
      feeCents += t.fee;
    } else if (t.type === "stripe_fee") {
      // A standalone fee is a negative amount, not a `fee` value.
      feeCents += t.fee - t.amount;
    } else if (dispute || REFUND_TYPES.has(t.type) || t.type === "refund_failure") {
      // A failed refund or a won dispute comes back positive and reduces the total.
      if (t.amount < 0) refundCount++;
      refundCents -= t.amount;
      feeCents += t.fee; // dispute fee, or a returned fee (negative)
    }
  }

  const sorted = [...payouts].sort((a, b) => a.arrival_date - b.arrival_date);

  return {
    contributionCount,
    grossCents,
    feeCents,
    refundCount,
    refundCents,
    otherCents: netCents - (grossCents - feeCents - refundCents),
    netCents,
    payouts: sorted.map(({ arrival_date, amount, status }) => ({ arrival_date, amount, status })),
    payoutTotalCents: sorted
      .filter((p) => p.status !== "failed" && p.status !== "canceled")
      .reduce((sum, p) => sum + p.amount, 0),
    activeMonthlyCount,
    hasActivity: activity > 0 || payouts.length > 0,
  };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => usd.format(cents / 100);

const arrival = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const FOOTER = "This is an automated report from rtfcarrollton.org. Reply to Clint with any questions.";

export function renderEmail(summary: Summary & { label: string }): { subject: string; text: string; html: string } {
  const s = summary;
  const subject = `RTF 7th Tradition report: ${s.label}`;
  const intro = s.hasActivity
    ? `7th Tradition card contributions through Stripe for ${s.label}.`
    : `There was no Stripe activity in ${s.label}.`;

  const totals: [string, string][] = [
    ["Contributions", String(s.contributionCount)],
    ["Total given", dollars(s.grossCents)],
    ["Stripe fees", dollars(s.feeCents)],
  ];
  if (s.refundCount || s.refundCents) {
    totals.push(["Refunds and disputes", `${s.refundCount} (${dollars(s.refundCents)})`]);
  }
  if (s.otherCents) totals.push(["Other adjustments", dollars(s.otherCents)]);
  totals.push(["Net to the group", dollars(s.netCents)]);
  totals.push(["Active monthly contributors (as of this report)", String(s.activeMonthlyCount)]);

  const payouts: [string, string][] = s.payouts.map((p) => [
    `${arrival(p.arrival_date)} (${p.status.replace(/_/g, " ")})`,
    dollars(p.amount),
  ]);
  if (payouts.length) payouts.push(["Total to the bank", dollars(s.payoutTotalCents)]);

  const lines = (rows: [string, string][]) => rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  const text = [
    intro,
    lines(totals),
    `Payouts to the bank\n${payouts.length ? lines(payouts) : "None this month."}`,
    FOOTER,
  ].join("\n\n");

  const table = (rows: [string, string][]) =>
    `<table style="border-collapse:collapse;width:100%">${rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 12px 6px 0;border-bottom:1px solid #ddd">${escapeHtml(k)}</td>` +
          `<td style="padding:6px 0;border-bottom:1px solid #ddd;text-align:right;white-space:nowrap">${escapeHtml(v)}</td></tr>`,
      )
      .join("")}</table>`;

  const html =
    `<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:480px">` +
    `<p>${escapeHtml(intro)}</p>${table(totals)}` +
    `<h3 style="font-size:15px;margin:24px 0 8px">Payouts to the bank</h3>` +
    (payouts.length ? table(payouts) : "<p>None this month.</p>") +
    `<p style="font-size:12px;color:#666;margin-top:24px">${FOOTER}</p></div>`;

  return { subject, text, html };
}
