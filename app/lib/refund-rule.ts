// The demo refund rule (PRODUCT_SPEC.md section 4.5). A made-up rule for the demo, not Wix's
// refund policy. It lives in code, not in the prompt: the agent can ask whether a purchase is
// eligible, but cannot change the answer, and nothing here moves money.
//
// A refund request is eligible only if all four checks pass:
//   1. The purchase is a premium site plan (not a domain or a third-party app).
//   2. It was bought or renewed 14 days ago or less.
//   3. It has not already been refunded.
//   4. The account has had no refund in the past 12 months (at most one refund a year).
// Even when eligible, a refund still needs a person to approve it.

import type { Account } from "./mock-accounts";

export const REFUND_WINDOW_DAYS = 14;
export const REFUND_LOOKBACK_DAYS = 365;

const DAY_MS = 24 * 60 * 60 * 1000;

export type RefundCheckId = "site_plan" | "within_window" | "not_refunded" | "no_recent_refund";

export interface RefundCheck {
  id: RefundCheckId;
  label: string; // the condition, as the Approvals card shows it
  passed: boolean;
  value: string; // what the rule found, e.g. "6 days" or "domain"
}

export interface RefundDecision {
  eligible: boolean;
  accountId: string;
  purchaseId: string;
  checks: RefundCheck[]; // always all four, in order, so the UI can show every row
  reason: string; // one plain sentence: why it passed or the first check that failed
}

/** Whole days between two instants, rounded down. */
export function daysBetween(earlier: Date, later: Date): number {
  return Math.floor((later.getTime() - earlier.getTime()) / DAY_MS);
}

/**
 * Check one purchase against the refund rule. Pure: the same inputs always give the same answer.
 * The account must come from the visitor's session, never from the model's arguments.
 * Returns null when the purchase is not on the account.
 */
export function checkRefundEligibility(account: Account, purchaseId: string, now: Date = new Date()): RefundDecision | null {
  const purchase = account.purchases.find((p) => p.id === purchaseId);
  if (!purchase) return null;

  const age = daysBetween(new Date(purchase.purchasedAt), now);
  const recentRefunds = account.purchases.filter(
    (p) => p.id !== purchase.id && p.refundedAt && daysBetween(new Date(p.refundedAt), now) < REFUND_LOOKBACK_DAYS,
  ).length;

  const checks: RefundCheck[] = [
    {
      id: "site_plan",
      label: "Premium site plan",
      passed: purchase.product === "premium_site_plan",
      value: purchase.product === "premium_site_plan" ? "yes" : purchase.product === "domain" ? "domain" : "app",
    },
    {
      id: "within_window",
      label: `Bought or renewed ${REFUND_WINDOW_DAYS} days ago or less`,
      passed: age >= 0 && age <= REFUND_WINDOW_DAYS,
      value: `${age} ${age === 1 ? "day" : "days"}`,
    },
    {
      id: "not_refunded",
      label: "Not already refunded",
      passed: purchase.refundedAt === null,
      value: purchase.refundedAt === null ? "yes" : "already refunded",
    },
    {
      id: "no_recent_refund",
      label: "At most one refund in 12 months",
      passed: recentRefunds === 0,
      value: recentRefunds === 0 ? "0 so far" : `${recentRefunds} in the past 12 months`,
    },
  ];

  const failed = checks.find((c) => !c.passed);
  const reason = failed
    ? FAIL_REASONS[failed.id](failed.value)
    : `Eligible: all ${checks.length} checks passed. A person still has to approve it.`;

  return { eligible: !failed, accountId: account.id, purchaseId: purchase.id, checks, reason };
}

const FAIL_REASONS: Record<RefundCheckId, (value: string) => string> = {
  site_plan: (v) => `Not eligible: only premium site plans can be refunded, and this is ${v === "domain" ? "a domain" : "an app"}.`,
  within_window: (v) => `Not eligible: bought or renewed ${v} ago, past the ${REFUND_WINDOW_DAYS}-day window.`,
  not_refunded: () => "Not eligible: this purchase has already been refunded.",
  no_recent_refund: () => "Not eligible: the account already had a refund in the past 12 months.",
};
