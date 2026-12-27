import test from "node:test";
import assert from "node:assert/strict";
import { monthRange, previousMonthRange, renderEmail, summarize } from "../lib/treasurer-report.ts";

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
