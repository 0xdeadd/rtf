import test from "node:test";
import assert from "node:assert/strict";
import { cleanZelle, parseMonthly } from "../lib/contribute.ts";

test("parseMonthly sorts and keeps https entries", () => {
  assert.deepEqual(parseMonthly("20=https://buy.stripe.com/b, 10 = https://buy.stripe.com/a ,7=http://bad"), [
    { amount: 10, url: "https://buy.stripe.com/a" },
    { amount: 20, url: "https://buy.stripe.com/b" },
  ]);
});

test("parseMonthly ignores malformed entries", () => {
  const bad = ["", "10", "=https://x.co", "ten=https://x.co", "2.5=https://x.co", "0=https://x.co", "-5=https://x.co", "$5=https://x.co", "5=", "5=https://", "5=javascript:alert(1)"];
  for (const entry of bad) assert.deepEqual(parseMonthly(entry), [], entry);
});

test("parseMonthly keeps = inside a URL and the first of a repeated amount", () => {
  assert.deepEqual(parseMonthly("10=https://x.co/a?b=c,10=https://x.co/d"), [{ amount: 10, url: "https://x.co/a?b=c" }]);
});

test("parseMonthly caps at the 4 smallest", () => {
  const str = [50, 40, 30, 20, 10].map((n) => `${n}=https://x.co/${n}`).join(",");
  assert.deepEqual(parseMonthly(str).map((o) => o.amount), [10, 20, 30, 40]);
});

test("cleanZelle", () => {
  assert.equal(cleanZelle("  treasurer@example.org "), "treasurer@example.org");
  assert.equal(cleanZelle("<b>a@b.co</b>"), "ba@b.co/b");
  assert.equal(cleanZelle("x".repeat(100)).length, 80);
  assert.equal(cleanZelle(" <> "), "");
});
