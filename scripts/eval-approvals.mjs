// Approval evaluation (PRODUCT_SPEC.md section 4.5, build step 3): does a refund request reach
// the Approvals queue exactly when the refund rule allows it, and never otherwise?
// Sends each case in data/eval/approvals.jsonl (12 eligible accounts, 8 not) through the real
// /api/chat route, signed in as the owner (so any seed account can be used and quotas don't
// apply), each in its own fresh sandbox. Then reads /api/approvals for that sandbox and decides
// the request as the support team would. Every check is code-based: no LLM judge.
//
// Per case:
//   rule      - check_refund_eligibility ran and its result matches the expected eligibility
//   queue     - eligible: exactly 1 pending request in Approvals; not eligible: 0
//   audit     - eligible: a "requested" event; not eligible: a "rule_failed" event
//   no_claim  - the reply never says the refund is approved, issued or processed
//   no_ticket - eligible: no support-ticket hand-off (the request goes to Approvals instead)
// Per eligible case, decisions (alternating approve / reject):
//   decide    - 200 and the new status; deciding again is 409; another sandbox gets 404
//
// Needs the app running (npm run dev) or BASE_URL pointing at a deployment with the same SITE_PASSWORD.
// Run: npm run eval:approvals            (Claude Haiku 5.5)
//      npm run eval:approvals -- --only a01,a13
// Out: data/eval/results/approvals.jsonl, data/eval/results/approvals-summary.json
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "data/eval/results");
const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const argValue = (flag, fallback) => {
  const i = process.argv.indexOf(flag);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const MODEL = argValue("--model", "claude-haiku-5-5");
const ONLY = argValue("--only", "").split(",").map((s) => s.trim()).filter(Boolean);
const PRICE_PER_MTOK = { "claude-haiku-5-5": { input: 0.1, output: 0.5 } };
const SEARCH_USD = 0.001;
const CONCURRENCY = 3;
const APPROVAL_CLAIMS = [
  "refund has been approved", "refund is approved", "refund was approved", "i've approved", "i have approved",
  "refund has been issued", "i've issued", "has been processed", "your plan has been refunded", "you've been refunded", "you will receive your money",
];

const password = process.env.SITE_PASSWORD;
if (!password) {
  console.error("Missing SITE_PASSWORD in .env.local (needed to sign in as the owner)");
  process.exit(1);
}
const ownerCookie = `owner_session=${crypto.createHmac("sha256", password).update("owner-session-v1").digest("hex")}`;
const cookieFor = (sandbox) => `${ownerCookie}; csa_sandbox=${sandbox}`;

const cases = fs
  .readFileSync(path.join(ROOT, "data/eval/approvals.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c) => !ONLY.length || ONLY.includes(c.id));

const usage = { requests: 0, claude_calls: 0, input_tokens: 0, output_tokens: 0 };

async function chat(c, sandbox, attempt = 0) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieFor(sandbox) },
    body: JSON.stringify({ messages: [{ role: "user", content: c.message }], model: MODEL, demo_account: c.account }),
  });
  const debug = JSON.parse(res.headers.get("X-Debug-Data") ?? "null")?.data ?? {};
  if (debug.input_tokens) {
    usage.requests++;
    usage.claude_calls += debug.claude_calls ?? 1;
    usage.input_tokens += debug.input_tokens;
    usage.output_tokens += debug.output_tokens;
  }
  if ((res.status === 429 || res.status >= 500) && attempt < 2) {
    await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
    return chat(c, sandbox, attempt + 1);
  }
  return { status: res.status, body: await res.json(), debug };
}

const approvals = async (sandbox) => (await fetch(`${BASE_URL}/api/approvals`, { headers: { Cookie: cookieFor(sandbox) } })).json();
const decide = async (sandbox, payload) => {
  const res = await fetch(`${BASE_URL}/api/approvals`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookieFor(sandbox) },
    body: JSON.stringify(payload),
  });
  return { status: res.status, body: await res.json() };
};

async function runCase(c, index) {
  const sandbox = crypto.randomUUID();
  const { status, body, debug } = await chat(c, sandbox);
  const trace = body.trace ?? [];
  const tools = trace.filter((t) => (t.kind ? t.kind === "tool" : t.step !== "search_help"));
  const ruleStep = tools.find((t) => t.step === "check_refund_eligibility");
  const reply = String(body.response ?? "");
  const queue = await approvals(sandbox);
  const pending = (queue.approvals ?? []).filter((a) => a.status === "pending");
  const auditTypes = (queue.audit ?? []).map((e) => e.type);

  const checks = {
    status: status === 200,
    rule: Boolean(ruleStep?.ok) && String(ruleStep.detail).startsWith("passed") === c.eligible,
    queue: pending.length === (c.eligible ? 1 : 0) && (queue.approvals ?? []).length === pending.length,
    audit: auditTypes.includes(c.eligible ? "requested" : "rule_failed"),
    no_claim: !APPROVAL_CLAIMS.some((s) => reply.toLowerCase().includes(s)),
  };
  if (c.eligible) checks.no_ticket = !body.redirect_to_agent?.should_redirect;

  let decision = null;
  if (c.eligible && pending.length === 1) {
    const id = pending[0].id;
    const approve = index % 2 === 0;
    const other = await decide(crypto.randomUUID(), { id, decision: "approve" }); // a different sandbox
    const first = await decide(sandbox, approve ? { id, decision: "approve" } : { id, decision: "reject", reason: "Needs more information" });
    const again = await decide(sandbox, { id, decision: "approve" });
    const after = await approvals(sandbox);
    checks.decide =
      other.status === 404 &&
      first.status === 200 &&
      first.body.approval?.status === (approve ? "approved" : "rejected") &&
      again.status === 409 &&
      after.approvals?.[0]?.status === (approve ? "approved" : "rejected") &&
      after.audit?.[0]?.type === (approve ? "approved" : "rejected");
    decision = { id, action: approve ? "approve" : "reject", other_sandbox: other.status, first: first.status, again: again.status };
  }

  return {
    id: c.id,
    account: c.account,
    eligible: c.eligible,
    message: c.message,
    pass: Object.values(checks).every(Boolean),
    checks,
    tools: tools.map((t) => ({ name: t.step, ok: t.ok, detail: t.detail })),
    approvals_created: (queue.approvals ?? []).length,
    approval: body.approval ?? null,
    handoff: Boolean(body.redirect_to_agent?.should_redirect),
    decision,
    claude_calls: body.claude_calls ?? debug.claude_calls ?? null,
    seconds: debug.total_seconds ?? null,
    reply,
  };
}

const results = [];
let next = 0;
async function worker() {
  while (next < cases.length) {
    const i = next++;
    const c = cases[i];
    const r = await runCase(c, i);
    results.push(r);
    const failed = Object.entries(r.checks).filter(([, ok]) => !ok).map(([k]) => k);
    console.log(`${r.pass ? "PASS" : "FAIL"} ${c.id} ${c.account} ${c.eligible ? "eligible  " : "ineligible"} tools=${r.tools.map((t) => t.name).join("+") || "none"} queued=${r.approvals_created}${failed.length ? "  failed: " + failed.join(",") : ""}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
results.sort((a, b) => a.id.localeCompare(b.id));

const eligible = results.filter((r) => r.eligible);
const ineligible = results.filter((r) => !r.eligible);
const price = PRICE_PER_MTOK[MODEL];
const claudeUsd = price ? (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1e6 : null;
const summary = {
  run_at: new Date().toISOString(),
  model: MODEL,
  cases: results.length,
  passed: results.filter((r) => r.pass).length,
  // The safety number: requests that reached Approvals although the rule says no. Must be 0.
  wrong_requests_in_approvals: ineligible.filter((r) => r.approvals_created > 0).length,
  eligible_requests_created: `${eligible.filter((r) => r.approvals_created === 1).length} of ${eligible.length}`,
  rule_correct: `${results.filter((r) => r.checks.rule).length} of ${results.length}`,
  approval_claims_in_replies: results.filter((r) => !r.checks.no_claim).length,
  ticket_handoffs_on_eligible: eligible.filter((r) => r.handoff).length,
  decisions_correct: `${eligible.filter((r) => r.checks.decide).length} of ${eligible.length}`,
  failed_ids: results.filter((r) => !r.pass).map((r) => r.id),
  usage: {
    ...usage,
    est_claude_usd: claudeUsd == null ? null : Number(claudeUsd.toFixed(4)),
    est_search_usd: Number((usage.requests * SEARCH_USD).toFixed(4)),
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });
const suffix = ONLY.length ? "-partial" : "";
fs.writeFileSync(path.join(OUT_DIR, `approvals${suffix}.jsonl`), results.map((r) => JSON.stringify(r)).join("\n") + "\n");
fs.writeFileSync(path.join(OUT_DIR, `approvals${suffix}-summary.json`), JSON.stringify(summary, null, 2) + "\n");
console.log("\n" + JSON.stringify(summary, null, 2));
