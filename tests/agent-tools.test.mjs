// Unit tests for the agent's read-only tools (PRODUCT_SPEC.md section 4.2-4.3, build step 2).
// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { AGENT_TOOLS, executeTool, TOOL_ATTEMPTS } from "../app/lib/agent-tools.ts";

const NOW = new Date("2026-12-07T12:00:00Z");
const ctx = (accountId = "A12", extra = {}) => ({ accountId, now: NOW, ...extra });
const parse = (o) => JSON.parse(o.content);

test("every tool is strict and takes no account id", () => {
  for (const t of AGENT_TOOLS) {
    assert.equal(t.strict, true, t.name);
    assert.equal(t.input_schema.additionalProperties, false, t.name);
    assert.ok(!Object.keys(t.input_schema.properties ?? {}).some((k) => /account|user|customer_id|^id$/i.test(k)), `${t.name} takes no account id`);
  }
  assert.deepEqual(AGENT_TOOLS.map((t) => t.name), ["lookup_account", "check_domain_status", "check_refund_eligibility", "request_refund_approval"]);
});

test("lookup_account returns the session's own plan and domains", async () => {
  const o = await executeTool("lookup_account", {}, ctx("A12"));
  assert.equal(o.ok, true);
  const r = parse(o);
  assert.equal(r.account, "Demo account A12");
  assert.equal(r.plans[0].days_ago, 6);
  assert.equal(r.plans[0].billing, "yearly");
  assert.deepEqual(r.domains, [{ name: "lunabakery.com", status: "pending_dns" }]);
  assert.equal(o.summary, "Premium plan, yearly, bought 6 days ago");
});

test("an account id slipped into the arguments is refused, not used", async () => {
  const o = await executeTool("lookup_account", { account_id: "A14" }, ctx("A12"));
  assert.equal(o.ok, false);
  assert.equal(o.invalidInput, true);
  assert.doesNotMatch(o.content, /northfield/);
});

test("check_domain_status reports a domain on the account, tolerating www and https", async () => {
  const o = await executeTool("check_domain_status", { domain: "https://www.LunaBakery.com/" }, ctx("A12"));
  const r = parse(o);
  assert.equal(r.found, true);
  assert.equal(r.status, "pending_dns");
  assert.match(r.meaning, /48 hours/);
});

test("check_domain_status won't reveal domains on other accounts", async () => {
  const o = await executeTool("check_domain_status", { domain: "northfieldyoga.com" }, ctx("A12"));
  const r = parse(o);
  assert.equal(o.ok, true);
  assert.equal(r.found, false);
  assert.equal(r.status, undefined);
});

test("check_domain_status needs a domain", async () => {
  const o = await executeTool("check_domain_status", {}, ctx("A12"));
  assert.equal(o.invalidInput, true);
});

test("check_refund_eligibility: A12 passes, A14 fails on the window", async () => {
  const yes = parse(await executeTool("check_refund_eligibility", {}, ctx("A12")));
  assert.equal(yes.eligible, true);
  assert.equal(yes.checks.length, 4);
  assert.match(yes.note, /needs a person to approve/);
  const no = await executeTool("check_refund_eligibility", {}, ctx("A14"));
  assert.equal(parse(no).eligible, false);
  assert.equal(no.summary, "failed: bought or renewed 14 days ago or less");
});

test("check_refund_eligibility on an account with no plan", async () => {
  const r = parse(await executeTool("check_refund_eligibility", {}, ctx("E03")));
  assert.equal(r.eligible, false);
});

test("a failing tool is retried once, then reported as failed", async () => {
  const o = await executeTool("lookup_account", {}, ctx("A12", { failTool: "lookup_account" }));
  assert.equal(o.ok, false);
  assert.equal(o.invalidInput, false);
  assert.equal(o.attempts, TOOL_ATTEMPTS);
  assert.match(o.summary, /failed twice/);
});

test("unknown tools are refused", async () => {
  const o = await executeTool("issue_refund", {}, ctx("A12"));
  assert.equal(o.ok, false);
  assert.equal(o.invalidInput, true);
});

test("there is no tool that issues a refund, charges or changes an account (requests only)", () => {
  assert.ok(!AGENT_TOOLS.some((t) => /issue|refund_now|charge|cancel|update|delete/.test(t.name)));
});
