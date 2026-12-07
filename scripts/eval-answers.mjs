// Live answer eval (PRODUCT_SPEC.md build step 8): the same 100 questions as the offline answer
// simulation (data/eval/sim/sample.jsonl: 50 expert-written + 50 simulated WixQA questions, spread
// across product areas), sent through the app's real /api/chat route on Claude Haiku 5.5 - the
// model, prompt, search, tools and loop visitors get. Signed in as the owner so visitor limits
// don't apply; balanced handoff policy; demo account A12.
//
// Grading is not done here (no API judge): the answers are graded in a Claude Code session with
// the rubric in scripts/eval-answers-grade-view.mjs, then summarised by eval-answers-summary.mjs.
//
// Needs the app running (npm run dev) or BASE_URL pointing at a deployment with the same SITE_PASSWORD.
// Run: npm run eval:answers            (~100 replies, about $0.35: Haiku plus one search each)
//      Re-running skips questions that already have an answer; --fresh starts over.
//      --only q056,q072 --out recheck   asks just those, into data/eval/live/recheck.jsonl (e.g. after a prompt change)
// Out: data/eval/live/answers.jsonl    per question: reply, handoff, sources (with the text Claude saw), trace, cost
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIVE = path.join(ROOT, "data/eval/live");
const argValue = (flag) => {
  const i = process.argv.indexOf(flag);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const ONLY = (argValue("--only") ?? "").split(",").filter(Boolean);
const OUT = path.join(LIVE, `${argValue("--out") ?? "answers"}.jsonl`);
const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const MODEL = "claude-haiku-5-5";
const CONCURRENCY = 3;

const password = process.env.SITE_PASSWORD;
if (!password) {
  console.error("Missing SITE_PASSWORD in .env.local (needed to sign in as the owner)");
  process.exit(1);
}
const ownerCookie = `owner_session=${crypto.createHmac("sha256", password).update("owner-session-v1").digest("hex")}`;

const readJsonl = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const sample = readJsonl(path.join(ROOT, "data/eval/sim/sample.jsonl")).filter((s) => !ONLY.length || ONLY.includes(s.id));
fs.mkdirSync(LIVE, { recursive: true });
if (process.argv.includes("--fresh")) fs.rmSync(OUT, { force: true });
const done = new Set(readJsonl(OUT).filter((a) => a.status === 200).map((a) => a.id));
// Keep only good rows from an earlier run; failed ones are asked again
fs.writeFileSync(OUT, readJsonl(OUT).filter((a) => a.status === 200).map((a) => JSON.stringify(a) + "\n").join(""));
const todo = sample.filter((s) => !done.has(s.id));
console.log(`${sample.length} questions, ${done.size} already answered, asking ${todo.length}`);

async function ask(question, attempt = 0) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: ownerCookie },
    body: JSON.stringify({ messages: [{ role: "user", content: question }], model: MODEL, escalation_level: "balanced", demo_account: "A12" }),
  });
  if ((res.status === 429 || res.status >= 500) && attempt < 2) {
    await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
    return ask(question, attempt + 1);
  }
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

let next = 0;
let spent = 0;
async function worker() {
  while (next < todo.length) {
    const s = todo[next++];
    const { status, body } = await ask(s.question);
    const row = {
      id: s.id,
      status,
      response: body.response ?? "",
      redirect_to_agent: body.redirect_to_agent ?? null,
      context_used: body.debug?.context_used ?? null,
      sources: (body.rag_sources ?? []).map((r) => ({ file: r.fileName, score: Number((r.score ?? 0).toFixed(3)), text: r.snippet })),
      tools: (body.trace ?? []).filter((t) => t.kind === "tool").map((t) => ({ name: t.step, ok: t.ok, detail: t.detail })),
      claude_calls: body.claude_calls ?? null,
      model: body.meta?.model ?? null,
      seconds: body.meta?.seconds ?? null,
      cost_usd: body.meta?.cost_usd ?? null,
    };
    spent += row.cost_usd ?? 0;
    fs.appendFileSync(OUT, JSON.stringify(row) + "\n");
    console.log(`${s.id} ${status} ${row.redirect_to_agent?.should_redirect ? "handoff" : "answer "} ${row.seconds ?? "-"}s $${(row.cost_usd ?? 0).toFixed(4)}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const all = readJsonl(OUT);
const failed = all.filter((a) => a.status !== 200);
console.log(`\n${all.length - failed.length}/${sample.length} answered${failed.length ? `, ${failed.length} failed: ${failed.map((a) => a.id).join(",")}` : ""}`);
console.log(`Estimated cost this run: $${spent.toFixed(3)} (Claude + search, list prices)`);
