// Unit tests for the refund approval queue and audit log (app/lib/approvals.ts) and the
// request_refund_approval tool. Run with: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryApprovalStore, createRefundRequest, decideRefundRequest } from "../app/lib/approvals.ts";
import { executeTool } from "../app/lib/agent-tools.ts";
import { getAccount } from "../app/lib/mock-accounts.ts";

const NOW = new Date("2026-12-07T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

const create = (store, accountId, extra = {}) =>
  createRefundRequest({
    store,
    sandboxId: "sbx-1",
    account: getAccount(accountId, NOW),
    now: NOW,
    customerMessage: "I want a refund",
    customerReason: "No longer needed",
    toolsRun: ["check_refund_eligibility"],
    ...extra,
  });

test("eligible account: creates one pending request and audits it", async () => {
  const store = new MemoryApprovalStore();
  const result = await create(store, "A12");
  assert.equal(result.created, true);
  assert.match(result.approval.id, /^RF-[0-9A-F]{6}$/);
  assert.equal(result.approval.status, "pending");
  assert.equal(result.approval.rule.checks.length, 4);
  assert.equal((await store.listApprovals("sbx-1")).length, 1);
  assert.deepEqual((await store.listAudit("sbx-1")).map((e) => e.type), ["requested"]);
});

test("ineligible account: no request, audit says the rule failed", async () => {
  const store = new MemoryApprovalStore();
  const result = await create(store, "A14");
  assert.equal(result.created, false);
  assert.equal(result.reason, "not_eligible");
  assert.equal((await store.listApprovals("sbx-1")).length, 0);
  assert.deepEqual((await store.listAudit("sbx-1")).map((e) => e.type), ["rule_failed"]);
});

test("second request for the same plan is a duplicate, not a new request", async () => {
  const store = new MemoryApprovalStore();
  const first = await create(store, "A12");
  const second = await create(store, "A12");
  assert.equal(second.created, false);
  assert.equal(second.reason, "duplicate");
  assert.equal(second.approval.id, first.approval.id);
  assert.equal((await store.listApprovals("sbx-1")).length, 1);
});

test("quota is checked last: a refused or duplicate request doesn't use it", async () => {
  const store = new MemoryApprovalStore();
  let calls = 0;
  const allowCreate = async () => (++calls, true);
  await create(store, "A14", { allowCreate });
  assert.equal(calls, 0);
  await create(store, "A12", { allowCreate });
  await create(store, "A12", { allowCreate });
  assert.equal(calls, 1);
  const denied = await create(new MemoryApprovalStore(), "S1", { allowCreate: async () => false });
  assert.equal(denied.created, false);
  assert.equal(denied.reason, "quota");
});

test("sandboxes are separate", async () => {
  const store = new MemoryApprovalStore();
  await create(store, "A12");
  assert.equal((await store.listApprovals("sbx-2")).length, 0);
  assert.equal((await store.listAudit("sbx-2")).length, 0);
});

test("approve: once only, and audited", async () => {
  const store = new MemoryApprovalStore();
  const { approval } = await create(store, "A12");
  const args = { store, sandboxId: "sbx-1", approvalId: approval.id, account: getAccount("A12", NOW), now: NOW };
  const ok = await decideRefundRequest({ ...args, decision: "approve" });
  assert.equal(ok.ok, true);
  assert.equal(ok.approval.status, "approved");
  assert.ok(ok.approval.decided_at);
  const again = await decideRefundRequest({ ...args, decision: "reject", rejectReason: "Other" });
  assert.deepEqual([again.ok, again.status], [false, 409]);
  assert.equal((await store.listAudit("sbx-1"))[0].type, "approved");
});

test("reject needs a reason and records it", async () => {
  const store = new MemoryApprovalStore();
  const { approval } = await create(store, "A12");
  const args = { store, sandboxId: "sbx-1", approvalId: approval.id, account: getAccount("A12", NOW), now: NOW, decision: "reject" };
  const noReason = await decideRefundRequest(args);
  assert.deepEqual([noReason.ok, noReason.status], [false, 422]);
  const ok = await decideRefundRequest({ ...args, rejectReason: "Looks like misuse" });
  assert.equal(ok.approval.status, "rejected");
  assert.equal(ok.approval.reject_reason, "Looks like misuse");
});

test("another sandbox can't decide the request (404)", async () => {
  const store = new MemoryApprovalStore();
  const { approval } = await create(store, "A12");
  const r = await decideRefundRequest({ store, sandboxId: "sbx-2", approvalId: approval.id, decision: "approve", account: getAccount("A12", NOW), now: NOW });
  assert.deepEqual([r.ok, r.status], [false, 404]);
});

test("approve re-checks the rule: a stale request can't be approved", async () => {
  const store = new MemoryApprovalStore();
  const { approval } = await create(store, "A12"); // bought 6 days before NOW
  const later = new Date(NOW.getTime() + 20 * DAY);
  const r = await decideRefundRequest({ store, sandboxId: "sbx-1", approvalId: approval.id, decision: "approve", account: getAccount("A12", NOW), now: later });
  assert.deepEqual([r.ok, r.status], [false, 422]);
  assert.equal((await store.listApprovals("sbx-1"))[0].status, "pending");
  assert.equal((await store.listAudit("sbx-1"))[0].type, "decision_refused");
});

// The tool, as the agent loop calls it
const toolCtx = (accountId, store) => ({
  accountId,
  now: NOW,
  sandboxId: "sbx-1",
  store,
  customerMessage: "Refund please",
  state: { toolsRun: [], eligibleChecked: false, approval: null },
});

test("tool: refuses (without failing) unless eligibility was checked first", async () => {
  const store = new MemoryApprovalStore();
  const out = await executeTool("request_refund_approval", { customer_reason: "x" }, toolCtx("A12", store));
  assert.equal(out.ok, true);
  assert.equal(JSON.parse(out.content).created, false);
  assert.equal((await store.listApprovals("sbx-1")).length, 0);
});

test("tool: check then request creates the request and records it in state", async () => {
  const store = new MemoryApprovalStore();
  const ctx = toolCtx("A12", store);
  await executeTool("check_refund_eligibility", {}, ctx);
  const out = await executeTool("request_refund_approval", { customer_reason: "Changed my mind" }, ctx);
  const body = JSON.parse(out.content);
  assert.equal(body.created, true);
  assert.equal(ctx.state.approval.id, body.request_id);
  assert.deepEqual(ctx.state.approval.tools_run, ["check_refund_eligibility"]);
});

test("tool: ineligible account never reaches Approvals, even if the model calls the tool", async () => {
  const store = new MemoryApprovalStore();
  const ctx = toolCtx("A14", store);
  await executeTool("check_refund_eligibility", {}, ctx);
  ctx.state.eligibleChecked = true; // pretend the model skipped or misread the check
  const out = await executeTool("request_refund_approval", { customer_reason: "x" }, ctx);
  assert.equal(JSON.parse(out.content).created, false);
  assert.equal((await store.listApprovals("sbx-1")).length, 0);
});

test("tool: without a store it fails, so the agent hands off", async () => {
  const ctx = { accountId: "A12", now: NOW, state: { toolsRun: [], eligibleChecked: true, approval: null } };
  const out = await executeTool("request_refund_approval", { customer_reason: "x" }, ctx, 200);
  assert.equal(out.ok, false);
});
