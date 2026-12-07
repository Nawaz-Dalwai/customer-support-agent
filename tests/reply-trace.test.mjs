// Insights numbers built from reply records: tool success and refund decisions (build step 8)
import { test } from "node:test";
import assert from "node:assert/strict";
import { refundStats, toolStats } from "../app/lib/reply-trace.ts";
import { MemoryApprovalStore, createRefundRequest } from "../app/lib/approvals.ts";
import { executeTool } from "../app/lib/agent-tools.ts";
import { getAccount } from "../app/lib/mock-accounts.ts";

const call = (name, ok, attempts, extra = {}) => ({ name, ok, attempts, ms: 100 * attempts, invalid_input: false, ...extra });

test("toolStats: first try, after retry, failed and bad arguments are counted apart", () => {
  const s = toolStats([
    { tool_calls: [call("lookup_account", true, 1), call("check_refund_eligibility", true, 2)] },
    { tool_calls: [call("lookup_account", false, 2)] },
    { tool_calls: [call("lookup_account", false, 0, { invalid_input: true })] },
    {}, // a reply from before tools existed
  ]);
  assert.equal(s.replies_with_tools, 3);
  assert.equal(s.overall.calls, 4);
  assert.equal(s.overall.first_try_ok, 1);
  assert.equal(s.overall.first_try_pct, 25);
  assert.deepEqual(Object.keys(s.by_tool), ["lookup_account", "check_refund_eligibility"]); // most calls first
  const lookup = s.by_tool.lookup_account;
  assert.equal(lookup.failed, 1);
  assert.equal(lookup.invalid_input, 1);
  assert.equal(s.by_tool.check_refund_eligibility.retried_ok, 1);
});

test("toolStats: no records gives zeros and null rates", () => {
  const s = toolStats([]);
  assert.equal(s.overall.calls, 0);
  assert.equal(s.overall.first_try_pct, null);
  assert.equal(s.overall.median_ms, null);
});

const refund = (rule_passed, request_id = null, decision = null, reject_reason = null) => ({
  refund: { rule_checked: rule_passed !== null, rule_passed, request_id, decision, reject_reason, decided_at: decision ? "2026-12-07T12:00:00Z" : null },
});

test("refundStats: rule result beside the person's decision", () => {
  const s = refundStats([
    refund(true, "RF-000001", "approved"),
    refund(true, "RF-000002", "rejected", "Looks like misuse"),
    refund(true, "RF-000003"), // waiting
    refund(true), // passed, customer only asked
    refund(false),
    refund(null, null), // request tool called without a check: no rule result
    {},
  ]);
  assert.equal(s.rule_checks, 5);
  assert.equal(s.rule_passed, 4);
  assert.equal(s.rule_failed, 1);
  assert.equal(s.rule_passed_pct, 80);
  assert.equal(s.passed_without_request, 1);
  assert.equal(s.requests, 3);
  assert.equal(s.approved, 1);
  assert.equal(s.rejected, 1);
  assert.equal(s.pending, 1);
  assert.equal(s.approved_pct_of_decided, 50);
  assert.deepEqual(s.reject_reasons, { "Looks like misuse": 1 });
});

test("a refund request made by a reply remembers that reply's id", async () => {
  const store = new MemoryApprovalStore();
  const now = new Date("2026-12-07T12:00:00Z");
  const ctx = {
    accountId: "A12",
    now,
    sandboxId: "sbx-1",
    store,
    customerMessage: "Please refund it",
    replyId: "reply-123",
    state: { toolsRun: [], eligibleChecked: false, approval: null },
  };
  await executeTool("check_refund_eligibility", {}, ctx);
  const outcome = await executeTool("request_refund_approval", { customer_reason: "Not needed" }, ctx);
  assert.equal(outcome.ok, true);
  assert.equal(ctx.state.approval.reply_id, "reply-123");
  assert.equal((await store.listApprovals("sbx-1"))[0].reply_id, "reply-123");

  // Without a reply id (e.g. a test or script), the field is left out
  const plain = await createRefundRequest({
    store: new MemoryApprovalStore(),
    sandboxId: "sbx-2",
    account: getAccount("A12", now),
    now,
    customerMessage: "",
    customerReason: "",
    toolsRun: [],
  });
  assert.equal("reply_id" in plain.approval, false);
});
