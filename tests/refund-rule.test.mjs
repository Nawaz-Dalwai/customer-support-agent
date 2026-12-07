// Unit tests for the demo refund rule and mock accounts (PRODUCT_SPEC.md sections 4.5 and 9, step 1).
// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCOUNT_SEEDS, getAccount, latestPlanPurchase } from "../app/lib/mock-accounts.ts";
import { checkRefundEligibility, daysBetween, REFUND_WINDOW_DAYS } from "../app/lib/refund-rule.ts";

const NOW = new Date("2026-12-07T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

const decide = (accountId, purchaseId) => {
  const account = getAccount(accountId, NOW);
  assert.ok(account, `account ${accountId} exists`);
  return checkRefundEligibility(account, purchaseId ?? latestPlanPurchase(account)?.id ?? account.purchases[0].id, NOW);
};

// Expected result for every seeded account: eligible, or the first check that fails.
const EXPECTED = {
  A12: "eligible",
  A14: "within_window",
  S1: "eligible",
  S3: "eligible", // the rule passes; the sample rejection was the support team's decision
  E01: "eligible",
  E02: "within_window",
  E03: "site_plan",
  E04: "site_plan",
  E05: "not_refunded",
  E06: "no_recent_refund",
  E07: "eligible",
  E08: "eligible",
  E09: "site_plan",
  R01: "eligible",
  R02: "eligible",
  R03: "eligible",
  R04: "eligible",
  R05: "eligible",
  R06: "eligible",
  N01: "within_window",
};

test("every seeded account has an expected result", () => {
  assert.deepEqual(Object.keys(EXPECTED).sort(), ACCOUNT_SEEDS.map((s) => s.id).sort());
});

for (const [id, expected] of Object.entries(EXPECTED)) {
  test(`${id}: ${ACCOUNT_SEEDS.find((s) => s.id === id).note}`, () => {
    const purchaseId = id === "E05" ? "E05-plan" : undefined; // E05's only plan is refunded, so name it
    const d = decide(id, purchaseId);
    assert.ok(d);
    if (expected === "eligible") {
      assert.equal(d.eligible, true, d.reason);
      assert.ok(d.checks.every((c) => c.passed));
    } else {
      assert.equal(d.eligible, false);
      assert.equal(d.checks.find((c) => !c.passed).id, expected);
    }
  });
}

test("walkthrough account A12 shows the values the Approvals card needs", () => {
  const d = decide("A12");
  assert.deepEqual(d.checks.map((c) => [c.id, c.value]), [
    ["site_plan", "yes"],
    ["within_window", "6 days"],
    ["not_refunded", "yes"],
    ["no_recent_refund", "0 so far"],
  ]);
  assert.match(d.reason, /still has to approve/);
});

test("A14 fails on the window only, and says so in plain words", () => {
  const d = decide("A14");
  assert.deepEqual(d.checks.filter((c) => !c.passed).map((c) => c.id), ["within_window"]);
  assert.equal(d.reason, "Not eligible: bought or renewed 112 days ago, past the 14-day window.");
});

test("the result always carries all four checks in order, even with several failures", () => {
  const d = decide("E09");
  assert.deepEqual(d.checks.map((c) => c.id), ["site_plan", "within_window", "not_refunded", "no_recent_refund"]);
  assert.deepEqual(d.checks.filter((c) => !c.passed).map((c) => c.id), ["site_plan", "within_window"]);
  assert.match(d.reason, /a domain/); // the reason names the first failure
});

// A one-purchase account, built by hand, for boundary tests.
const planBoughtAt = (purchasedAt, extra = {}) => ({
  id: "T1",
  label: "Test",
  sample: false,
  purchases: [{ id: "T1-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", purchasedAt, renewsOn: purchasedAt, refundedAt: null, ...extra }],
});

test("window boundary: 14 days and 23 hours is still day 14; 15 days is out", () => {
  const in14 = planBoughtAt(new Date(NOW.getTime() - (14 * DAY + 23 * 60 * 60 * 1000)).toISOString());
  const at15 = planBoughtAt(new Date(NOW.getTime() - 15 * DAY).toISOString());
  assert.equal(checkRefundEligibility(in14, "T1-plan", NOW).eligible, true);
  assert.equal(checkRefundEligibility(at15, "T1-plan", NOW).eligible, false);
  assert.equal(REFUND_WINDOW_DAYS, 14);
});

test("a purchase dated in the future is not eligible", () => {
  const future = planBoughtAt(new Date(NOW.getTime() + 2 * DAY).toISOString());
  const d = checkRefundEligibility(future, "T1-plan", NOW);
  assert.equal(d.eligible, false);
  assert.equal(d.checks.find((c) => !c.passed).id, "within_window");
});

test("a refund exactly 365 days ago no longer counts; 364 days ago does", () => {
  const withOldRefund = (days) => ({
    ...planBoughtAt(new Date(NOW.getTime() - 2 * DAY).toISOString()),
    purchases: [
      ...planBoughtAt(new Date(NOW.getTime() - 2 * DAY).toISOString()).purchases,
      { id: "T1-old", product: "premium_site_plan", name: "Premium plan", billing: "monthly", purchasedAt: new Date(NOW.getTime() - (days + 10) * DAY).toISOString(), renewsOn: "", refundedAt: new Date(NOW.getTime() - days * DAY).toISOString() },
    ],
  });
  assert.equal(checkRefundEligibility(withOldRefund(365), "T1-plan", NOW).eligible, true);
  assert.equal(checkRefundEligibility(withOldRefund(364), "T1-plan", NOW).eligible, false);
});

test("a purchase that is not on the account returns null", () => {
  const account = getAccount("A12", NOW);
  assert.equal(checkRefundEligibility(account, "A14-plan", NOW), null);
});

test("the rule is pure: same answer twice, account left unchanged", () => {
  const account = getAccount("E06", NOW);
  const before = JSON.stringify(account);
  const a = checkRefundEligibility(account, "E06-plan", NOW);
  const b = checkRefundEligibility(account, "E06-plan", NOW);
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(account), before);
});

test("demo cases stay the same whatever today's date is", () => {
  for (const now of [new Date("2027-03-01T00:00:00Z"), new Date("2028-07-15T18:30:00Z")]) {
    assert.equal(checkRefundEligibility(getAccount("A12", now), "A12-plan", now).eligible, true);
    assert.equal(checkRefundEligibility(getAccount("A14", now), "A14-plan", now).eligible, false);
  }
});

test("latestPlanPurchase picks the newest plan that has not been refunded", () => {
  assert.equal(latestPlanPurchase(getAccount("E06", NOW)).id, "E06-plan");
  assert.equal(latestPlanPurchase(getAccount("E03", NOW)), undefined); // domain only
});

test("unknown account ids return undefined", () => {
  assert.equal(getAccount("nope", NOW), undefined);
});

test("renewal dates follow billing", () => {
  const monthly = getAccount("S1", NOW).purchases[0];
  const yearly = getAccount("A12", NOW).purchases[0];
  assert.equal(daysBetween(new Date(monthly.purchasedAt), new Date(monthly.renewsOn)) >= 28, true);
  assert.equal(daysBetween(new Date(yearly.purchasedAt), new Date(yearly.renewsOn)) >= 365, true);
});

test("mock purchases hold no prices or payment details", () => {
  const allowed = ["billing", "id", "name", "product", "purchasedAt", "refundedAt", "renewsOn"];
  for (const seed of ACCOUNT_SEEDS) {
    for (const p of getAccount(seed.id, NOW).purchases) assert.deepEqual(Object.keys(p).sort(), allowed);
  }
});
