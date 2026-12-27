import test from "node:test";
import assert from "node:assert/strict";
import {
  displayName,
  loadCharges,
  monthRange,
  previousMonthRange,
  renderEmail,
  showNames,
  summarize,
  trimCharges,
} from "../lib/treasurer-report.ts";

const unix = (iso: string) => Date.parse(iso) / 1000;
const range = (now: string) => {
  const r = previousMonthRange(new Date(now));
  return [r.label, r.start, r.end];
};

test("previousMonthRange mid year", () => {
  assert.deepEqual(range("2026-07-01T14:00:00Z"), [
    "June 2026",
    unix("2026-06-01T00:00:00-04:00"),
    unix("2026-07-01T00:00:00-04:00"),
  ]);
});

test("previousMonthRange January rolls back a year", () => {
  assert.deepEqual(range("2027-01-01T14:00:00Z"), [
    "December 2026",
    unix("2026-12-01T00:00:00-05:00"),
    unix("2027-01-01T00:00:00-05:00"),
  ]);
});

test("previousMonthRange across DST changes", () => {
  assert.deepEqual(range("2027-04-01T14:00:00Z"), [
    "March 2027",
    unix("2027-03-01T00:00:00-05:00"),
    unix("2027-04-01T00:00:00-04:00"),
  ]);
  // November 1 2026 is itself the fall back day.
  assert.deepEqual(range("2026-12-01T14:00:00Z"), [
    "November 2026",
    unix("2026-11-01T00:00:00-04:00"),
    unix("2026-12-01T00:00:00-05:00"),
  ]);
});

test("previousMonthRange uses the Eastern date, not the UTC date", () => {
  assert.equal(previousMonthRange(new Date("2027-01-01T03:00:00Z")).month, "2026-11");
});

test("payout bounds are UTC so a 1st of the month arrival stays in its month", () => {
  const r = monthRange(2026, 12);
  assert.equal(r.payoutStart, unix("2026-12-01T00:00:00Z"));
  assert.equal(r.payoutEnd, unix("2027-01-01T00:00:00Z"));
});

const bt = (type: string, amount: number, fee = 0, reporting_category?: string) => ({
  type,
  reporting_category,
  amount,
  fee,
  net: amount - fee,
});

const transactions = [
  bt("charge", 1000, 59),
  bt("payment", 2000, 88),
  bt("charge", 500, 45),
  bt("refund", -500),
  bt("stripe_fee", -30),
  bt("payout", -2000),
];
const payouts = [
  { arrival_date: unix("2026-12-20T00:00:00Z"), amount: 778, status: "failed" },
  { arrival_date: unix("2026-12-09T00:00:00Z"), amount: 2000, status: "paid" },
];

test("summarize totals", () => {
  const s = summarize(transactions, payouts, 4);
  assert.equal(s.contributionCount, 3);
  assert.equal(s.grossCents, 3500);
  assert.equal(s.feeCents, 222);
  assert.equal(s.refundCount, 1);
  assert.equal(s.refundCents, 500);
  assert.equal(s.otherCents, 0);
  assert.equal(s.netCents, 2778);
  assert.deepEqual(s.payouts.map((p) => p.amount), [2000, 778]);
  assert.equal(s.payoutTotalCents, 2000);
  assert.equal(s.activeMonthlyCount, 4);
});

test("summarize handles a lost dispute, a won one and other adjustments", () => {
  const lost = summarize([bt("adjustment", -1000, 1500, "dispute")], [], 0);
  assert.deepEqual([lost.refundCount, lost.refundCents, lost.feeCents, lost.netCents], [1, 1000, 1500, -2500]);
  const won = summarize([bt("adjustment", 1000, -1500, "dispute_reversal")], [], 0);
  assert.deepEqual([won.refundCount, won.refundCents, won.feeCents], [0, -1000, -1500]);
  const other = summarize([bt("adjustment", 25, 0, "other_adjustment")], [], 0);
  assert.deepEqual([other.refundCount, other.otherCents, other.netCents], [0, 25, 25]);
});

test("summarize empty month", () => {
  const s = summarize([], [], 0);
  assert.equal(s.hasActivity, false);
  assert.deepEqual([s.contributionCount, s.grossCents, s.netCents, s.payoutTotalCents], [0, 0, 0, 0]);
});

test("renderEmail has the totals and no long dashes", () => {
  const email = renderEmail({ label: "December 2026", ...summarize(transactions, payouts, 4) });
  assert.equal(email.subject, "RTF 7th Tradition report: December 2026");
  for (const body of [email.text, email.html]) {
    for (const want of ["$35.00", "$2.22", "$5.00", "$27.78", "$20.00", "Dec 9"]) assert.ok(body.includes(want), want);
    assert.ok(body.includes("Reply to Clint"));
    assert.ok(!body.includes("no Stripe activity"));
  }
  assert.ok(!/[\u2013\u2014]/.test(email.subject + email.text + email.html));
});

test("renderEmail says plainly when a month had no activity", () => {
  const email = renderEmail({ label: "December 2026", ...summarize([], [], 0) });
  for (const body of [email.text, email.html]) assert.ok(body.includes("There was no Stripe activity in December 2026."));
  assert.ok(!/[\u2013\u2014]/.test(email.text + email.html));
});

test("displayName is first name and last initial", () => {
  const cases: [string | null | undefined, string][] = [
    ["Serena Robbins", "Serena R."],
    ["mary ann o'neil", "Mary O."],
    ["Cher", "Cher"],
    ["", "Name not given"],
    ["   ", "Name not given"],
    [null, "Name not given"],
    [undefined, "Name not given"],
    ["  serena    robbins  ", "Serena R."],
    ["Ana Smith-Jones", "Ana S."],
    ["jo@example.com", "Name not given"],
    ["Jo Smith jo@example.com", "Name not given"],
    ["Robbins, Serena", "Name not given"],
    ["4242 4242 4242 4242", "Name not given"],
  ];
  for (const [input, want] of cases) assert.equal(displayName(input), want, String(input));
});

const raw = (id: string, iso: string, name: string | null, extra: object = {}) => ({
  id,
  created: unix(iso),
  amount: 1000,
  amount_refunded: 0,
  refunded: false,
  status: "succeeded",
  captured: true,
  billing_details: { name, email: "giver@example.com" },
  receipt_email: "giver@example.com",
  payment_method_details: { card: { last4: "4242" } },
  ...extra,
});

const rawCharges = [
  raw("ch_3", "2026-12-28T03:00:00Z", "Mary Oneil", { description: "Subscription creation" }),
  raw("ch_1", "2026-12-02T15:00:00Z", "Serena Robbins", { invoice: "in_1" }),
  raw("ch_2", "2026-12-10T15:00:00Z", "Walter Hendricks", { amount_refunded: 400 }),
  raw("ch_4", "2026-12-29T15:00:00Z", "buyer@example.com", { amount_refunded: 1000, refunded: true }),
  raw("ch_failed", "2026-12-03T15:00:00Z", "Failed Person", { status: "failed" }),
  raw("ch_open", "2026-12-04T15:00:00Z", "Uncaptured Person", { captured: false }),
];

const emailFor = (charges?: ReturnType<typeof trimCharges>) =>
  renderEmail({ label: "December 2026", ...summarize(transactions, payouts, 4, charges) });

test("trimCharges keeps only successful charges and only the report fields", () => {
  const charges = trimCharges(rawCharges);
  assert.deepEqual(charges.map((c) => c.id), ["ch_3", "ch_1", "ch_2", "ch_4"]);
  assert.deepEqual(Object.keys(charges[0]).sort(), [
    "amount",
    "amountRefunded",
    "created",
    "id",
    "monthly",
    "name",
    "refunded",
  ]);
  assert.deepEqual(charges.map((c) => c.monthly), [true, true, false, false]);
});

test("contributions are listed by date with first name and last initial", () => {
  const { contributions } = summarize(transactions, payouts, 4, trimCharges(rawCharges));
  assert.deepEqual(contributions, [
    { date: "Dec 2", name: "Serena R.", amountCents: 1000, kind: "Monthly", refundedCents: 0 },
    { date: "Dec 10", name: "Walter H.", amountCents: 1000, kind: "One time", refundedCents: 400 },
    { date: "Dec 27", name: "Mary O.", amountCents: 1000, kind: "Monthly", refundedCents: 0 },
    { date: "Dec 29", name: "Name not given", amountCents: 1000, kind: "One time", refundedCents: 1000 },
  ]);
});

test("renderEmail lists contributions and notes refunds without leaking details", () => {
  const email = emailFor(trimCharges(rawCharges));
  assert.ok(email.text.includes("Dec 2, Serena R., $10.00, Monthly\n"));
  assert.ok(email.text.includes("Dec 10, Walter H., $10.00, One time, refunded $4.00"));
  assert.ok(email.text.includes("Dec 29, Name not given, $10.00, One time, refunded"));
  assert.ok(email.html.includes("One time (refunded $4.00)"));
  for (const body of [email.text, email.html]) {
    for (const want of ["Contributions", "Serena R.", "first name and last initial only", "Reply to Clint"]) {
      assert.ok(body.includes(want), want);
    }
  }
  const all = email.subject + email.text + email.html;
  for (const never of ["@", "4242", "Robbins", "Oneil", "Hendricks", "Failed", "Uncaptured"]) {
    assert.ok(!all.includes(never), never);
  }
  assert.ok(!/[\u2013\u2014]/.test(all));
});

test("an empty list omits the section", () => {
  assert.deepEqual(emailFor([]), emailFor());
});

test("names are on only when the switch is exactly 1", () => {
  assert.equal(showNames("1"), true);
  for (const value of [undefined, "", "0", "true", "yes", " 1"]) assert.equal(showNames(value), false, String(value));
});

test("names off: charges are never read and the email is totals only", async () => {
  let reads = 0;
  const result = await loadCharges(false, async () => {
    reads++;
    return trimCharges(rawCharges);
  });
  assert.equal(reads, 0);
  assert.deepEqual(result, { unavailable: false });
  assert.ok(!("contributions" in summarize(transactions, payouts, 4, result.charges)));
  const email = emailFor(result.charges);
  for (const body of [email.text, email.html]) {
    assert.ok(!body.includes("Serena"));
    assert.ok(!body.includes("first name and last initial"));
    assert.ok(!body.includes("Contribution list unavailable"));
  }
});

test("a key without Charges read still gives the totals", async () => {
  const fail = (status: number) => async () => {
    throw Object.assign(new Error("Stripe charges failed"), { status });
  };
  assert.deepEqual(await loadCharges(true, fail(403)), { unavailable: true });
  await assert.rejects(loadCharges(true, fail(500)), /Stripe charges failed/);

  const email = renderEmail({
    label: "December 2026",
    ...summarize(transactions, payouts, 4),
    contributionsUnavailable: true,
  });
  for (const body of [email.text, email.html]) {
    assert.ok(body.includes("Contribution list unavailable (the report key needs Charges read access)."));
    assert.ok(body.includes("$35.00"));
  }
});
