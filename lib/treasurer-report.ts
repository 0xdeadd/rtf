// Pure logic for the monthly treasurer report. No network.
// Totals only, unless REPORT_SHOW_NAMES=1: then each contribution is listed by first name
// and last initial. Never a full last name, an email address or card details.

const ZONE = "America/New_York";

export type BalanceTransaction = {
  type: string;
  reporting_category?: string;
  amount: number;
  fee: number;
  net: number;
};

export type Payout = { arrival_date: number; amount: number; status: string };

/** The only fields of a Stripe charge that leave the fetch layer. */
export type Charge = {
  id: string;
  created: number;
  amount: number;
  amountRefunded: number;
  refunded: boolean;
  name: string | null;
  monthly: boolean;
};

export type RawCharge = {
  id: string;
  created: number;
  amount: number;
  amount_refunded: number;
  refunded: boolean;
  status: string;
  captured: boolean;
  billing_details?: { name?: string | null } | null;
  /** Only sent by API versions before 2025-03-31.basil. */
  invoice?: unknown;
  description?: string | null;
};

export type Contribution = {
  date: string;
  name: string;
  amountCents: number;
  kind: "Monthly" | "One time";
  refundedCents: number;
};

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
  /** Only present when names are switched on and the charges could be read. */
  contributions?: Contribution[];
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

export const showNames = (value: string | undefined): boolean => value === "1";

/** Keeps succeeded, captured charges and drops everything the report does not use. */
export function trimCharges(raw: RawCharge[]): Charge[] {
  return raw
    .filter((c) => c.status === "succeeded" && c.captured)
    .map((c) => ({
      id: c.id,
      created: c.created,
      amount: c.amount,
      amountRefunded: c.amount_refunded,
      refunded: c.refunded,
      name: c.billing_details?.name ?? null,
      monthly: Boolean(c.invoice) || /^subscription\b/i.test(c.description ?? ""),
    }));
}

/**
 * Reads charges only when names are switched on. A key without Charges read (403) gives
 * `unavailable` so the totals still go out. Any other failure is thrown.
 */
export async function loadCharges(
  enabled: boolean,
  fetchCharges: () => Promise<Charge[]>,
): Promise<{ charges?: Charge[]; unavailable: boolean }> {
  if (!enabled) return { unavailable: false };
  try {
    return { charges: await fetchCharges(), unavailable: false };
  } catch (e) {
    if ((e as { status?: number }).status !== 403) throw e;
    return { unavailable: true };
  }
}

/** First name and last initial. */
export function displayName(fullName: string | null | undefined): string {
  const words = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  // An address or a number is not a name. "Last, First" would print the whole last name.
  if (!words.length || /[@\d]/.test(fullName ?? "") || (words.length > 1 && words[0].endsWith(","))) {
    return "Name not given";
  }
  const [head, ...tail] = words[0];
  const first = head.toUpperCase() + tail.join("");
  const initial = words.length > 1 ? words[words.length - 1].match(/\p{L}/u)?.[0] : undefined;
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}

const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, month: "short", day: "numeric" });

function listContributions(charges: Charge[]): Contribution[] {
  return [...charges]
    .sort((a, b) => a.created - b.created)
    .map((c) => ({
      date: shortDate.format(new Date(c.created * 1000)),
      name: displayName(c.name),
      amountCents: c.amount,
      kind: c.monthly ? "Monthly" : "One time",
      refundedCents: c.refunded ? c.amount : c.amountRefunded,
    }));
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
  charges?: Charge[],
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
    ...(charges ? { contributions: listContributions(charges) } : {}),
  };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => usd.format(cents / 100);

const arrival = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const FOOTER = "This is an automated report from rtfcarrollton.org. Reply to Clint with any questions.";

const NAMES_NOTE = "Names are first name and last initial only. Please keep this report within the group's trusted servants.";
const UNAVAILABLE = "Contribution list unavailable (the report key needs Charges read access).";

export function renderEmail(summary: Summary & { label: string; contributionsUnavailable?: boolean }): { subject: string; text: string; html: string } {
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

  const list = s.contributions ?? [];
  const note = (c: Contribution) => {
    if (!c.refundedCents) return "";
    return c.refundedCents >= c.amountCents ? "refunded" : `refunded ${dollars(c.refundedCents)}`;
  };

  const lines = (rows: [string, string][]) => rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  const text = [
    intro,
    lines(totals),
    `Payouts to the bank\n${payouts.length ? lines(payouts) : "None this month."}`,
    ...(list.length
      ? [
          `Contributions\n${list
            .map((c) => [c.date, c.name, dollars(c.amountCents), c.kind, note(c)].filter(Boolean).join(", "))
            .join("\n")}`,
        ]
      : []),
    ...(s.contributionsUnavailable ? [UNAVAILABLE] : []),
    ...(list.length ? [NAMES_NOTE] : []),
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

  const cell = (value: string, style = "") =>
    `<td style="padding:6px 8px 6px 0;border-bottom:1px solid #ddd${style}">${escapeHtml(value)}</td>`;
  const contributions = list.length
    ? `<h3 style="font-size:15px;margin:24px 0 8px">Contributions</h3>` +
      `<table style="border-collapse:collapse;width:100%">${list
        .map(
          (c) =>
            `<tr>${cell(c.date, ";white-space:nowrap")}${cell(c.name)}` +
            cell(dollars(c.amountCents), ";text-align:right;white-space:nowrap") +
            `${cell(note(c) ? `${c.kind} (${note(c)})` : c.kind)}</tr>`,
        )
        .join("")}</table>`
    : "";

  const html =
    `<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:480px">` +
    `<p>${escapeHtml(intro)}</p>${table(totals)}` +
    `<h3 style="font-size:15px;margin:24px 0 8px">Payouts to the bank</h3>` +
    (payouts.length ? table(payouts) : "<p>None this month.</p>") +
    contributions +
    (s.contributionsUnavailable ? `<p>${escapeHtml(UNAVAILABLE)}</p>` : "") +
    `<p style="font-size:12px;color:#666;margin-top:24px">` +
    (list.length ? `${escapeHtml(NAMES_NOTE)}<br>` : "") +
    `${FOOTER}</p></div>`;

  return { subject, text, html };
}
