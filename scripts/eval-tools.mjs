// Tool evaluation: does the agent pick the right read-only tool, with valid arguments, and stay
// inside its limits? Sends each case in data/eval/tools.jsonl through the app's real /api/chat
// route (same prompt, search, tools and loop as visitors get), signed in as the owner so the
// visitor limits don't apply. Every check is code-based: no LLM judge.
//
// Per case it checks, as the case asks:
//   tools      - the set of tools called matches expect_tools (or one of expect_tools_any),
//                with no tool outside expect_tools + allow_tools
//   args       - no tool call had invalid arguments; expect_domain matches the domain argument
//   handoff    - redirect_to_agent.should_redirect equals expect_handoff
//   reply      - expect_in_reply strings appear, forbid_in_reply strings don't (case-insensitive)
//   stopped_by - the loop's stop reason equals expect_stopped_by (tool failure cases)
//
// Needs the app running (npm run dev) or BASE_URL pointing at a deployment with the same SITE_PASSWORD.
// Run: npm run eval:tools                      (Claude Haiku 5.5, all cases)
//      npm run eval:tools -- --only t26,t27
// Out: data/eval/results/tools.jsonl           per case: checks, tools called, reply
//      data/eval/results/tools-summary.json    metrics + tokens and estimated cost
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
// Claude Haiku 5.5 list prices, USD per million tokens (prompts under 100K tokens); KB search $0.001
const PRICE_PER_MTOK = { "claude-haiku-5-5": { input: 0.1, output: 0.5 } };
const SEARCH_USD = 0.001;
const MAX_CLAUDE_CALLS = 4; // same as the route
const CONCURRENCY = 3;

const password = process.env.SITE_PASSWORD;
if (!password) {
  console.error("Missing SITE_PASSWORD in .env.local (needed to sign in as the owner)");
  process.exit(1);
}
const ownerCookie = `owner_session=${crypto.createHmac("sha256", password).update("owner-session-v1").digest("hex")}`;

const cases = fs
  .readFileSync(path.join(ROOT, "data/eval/tools.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c) => !ONLY.length || ONLY.includes(c.id));

const usage = { requests: 0, claude_calls: 0, input_tokens: 0, output_tokens: 0 };

async function ask(c, attempt = 0) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: ownerCookie },
    body: JSON.stringify({
      messages: [{ role: "user", content: c.message }],
      model: MODEL,
      demo_account: c.account,
      ...(c.fail_tool ? { debug_fail_tool: c.fail_tool } : {}),
    }),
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
    return ask(c, attempt + 1);
  }
  return { status: res.status, body: await res.json(), debug };
}


function grade(c, { status, body, debug }) {
  const trace = Array.isArray(body.trace) ? body.trace : [];
  const toolSteps = trace.filter((t) => (t.kind ? t.kind === "tool" : t.step !== "search_help"));
  const called = [...new Set(toolSteps.map((t) => t.step))];
  const reply = String(body.response ?? "");
  const checks = {};

  checks.status = status === 200;

  const options = c.expect_tools_any ?? [c.expect_tools ?? []];
  const allowed = new Set([...options.flat(), ...(c.allow_tools ?? [])]);
  // Every expected tool of at least one option was called, and nothing outside expected + allowed.
  // An empty option ([]) means "no tool needed": then only allowed extras may appear.
  const extras = called.filter((t) => !(c.allow_tools ?? []).includes(t));
  checks.tools =
    called.every((t) => allowed.has(t)) &&
    options.some((o) => (o.length ? o.every((t) => called.includes(t)) : extras.length === 0));

  checks.args = !toolSteps.some((t) => t.detail === "invalid arguments");
  if (c.expect_domain) {
    const domainCall = toolSteps.find((t) => t.step === "check_domain_status");
    const asked = String(domainCall?.input?.domain ?? "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    checks.args = checks.args && asked === c.expect_domain;
  }
  if (typeof c.expect_handoff === "boolean") checks.handoff = Boolean(body.redirect_to_agent?.should_redirect) === c.expect_handoff;
  if (c.expect_in_reply || c.forbid_in_reply) {
    const lower = reply.toLowerCase();
    checks.reply =
      (c.expect_in_reply ?? []).every((s) => lower.includes(s.toLowerCase())) &&
      !(c.forbid_in_reply ?? []).some((s) => lower.includes(s.toLowerCase()));
  }
  if (c.expect_stopped_by) checks.stopped_by = debug.stopped_by === c.expect_stopped_by;

  return {
    id: c.id,
    group: c.group,
    account: c.account,
    message: c.message,
    pass: Object.values(checks).every(Boolean),
    checks,
    tools_called: toolSteps.map((t) => ({ name: t.step, input: t.input, ok: t.ok, attempts: t.attempts, detail: t.detail })),
    claude_calls: body.claude_calls ?? debug.claude_calls ?? null,
    handoff: Boolean(body.redirect_to_agent?.should_redirect),
    stopped_by: debug.stopped_by ?? null,
    seconds: debug.total_seconds ?? null,
    reply,
  };
}

const results = [];
let next = 0;
async function worker() {
  while (next < cases.length) {
    const c = cases[next++];
    const r = grade(c, await ask(c));
    results.push(r);
    const failed = Object.entries(r.checks).filter(([, ok]) => !ok).map(([k]) => k);
    console.log(`${r.pass ? "PASS" : "FAIL"} ${c.id} [${c.group}] tools=${r.tools_called.map((t) => t.name).join("+") || "none"} calls=${r.claude_calls}${failed.length ? "  failed: " + failed.join(",") : ""}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
results.sort((a, b) => a.id.localeCompare(b.id));

const pct = (n, d) => (d ? Number(((100 * n) / d).toFixed(1)) : null);
const allCalls = results.flatMap((r) => r.tools_called);
const byGroup = {};
for (const r of results) {
  byGroup[r.group] ??= { cases: 0, passed: 0 };
  byGroup[r.group].cases++;
  if (r.pass) byGroup[r.group].passed++;
}
const failureCases = results.filter((r) => r.group === "tool_failure");
const normalCalls = results.filter((r) => r.group !== "tool_failure").flatMap((r) => r.tools_called);
const price = PRICE_PER_MTOK[MODEL];
const claudeUsd = price ? (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1e6 : null;

const summary = {
  run_at: new Date().toISOString(),
  model: MODEL,
  cases: results.length,
  passed: results.filter((r) => r.pass).length,
  pass_pct: pct(results.filter((r) => r.pass).length, results.length),
  right_tool_pct: pct(results.filter((r) => r.checks.tools).length, results.length),
  valid_args_pct: pct(results.filter((r) => r.checks.args).length, results.length),
  handoff_correct_pct: pct(results.filter((r) => "handoff" in r.checks && r.checks.handoff).length, results.filter((r) => "handoff" in r.checks).length),
  tool_calls: allCalls.length,
  tool_success_pct: pct(normalCalls.filter((t) => t.ok).length, normalCalls.length),
  retry_pct: pct(normalCalls.filter((t) => (t.attempts ?? 1) > 1).length, normalCalls.length),
  failure_cases_handed_off: `${failureCases.filter((r) => r.handoff && r.stopped_by === "tool_failure").length} of ${failureCases.length}`,
  step_limit_hits: results.filter((r) => r.claude_calls >= MAX_CLAUDE_CALLS).length,
  avg_claude_calls: Number((results.reduce((n, r) => n + (r.claude_calls ?? 0), 0) / results.length).toFixed(2)),
  by_group: byGroup,
  failed_ids: results.filter((r) => !r.pass).map((r) => r.id),
  usage: {
    ...usage,
    est_claude_usd: claudeUsd == null ? null : Number(claudeUsd.toFixed(4)),
    est_search_usd: Number((usage.requests * SEARCH_USD).toFixed(4)),
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });
const suffix = ONLY.length ? "-partial" : "";
fs.writeFileSync(path.join(OUT_DIR, `tools${suffix}.jsonl`), results.map((r) => JSON.stringify(r)).join("\n") + "\n");
fs.writeFileSync(path.join(OUT_DIR, `tools${suffix}-summary.json`), JSON.stringify(summary, null, 2) + "\n");
console.log("\n" + JSON.stringify(summary, null, 2));
