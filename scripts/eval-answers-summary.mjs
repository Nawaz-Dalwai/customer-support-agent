// Summarise the live answer eval (all numbers computed here, not by hand) and write the
// 20-question spot-check sheet for a person to check the grading.
// Run: npm run eval:answers:summary   (after eval:answers and grading)
// Out: data/eval/results/answers-live-summary.json
//      data/eval/live/spot-check.md     20 answers with their grades, for a person to agree or disagree
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIVE = path.join(ROOT, "data/eval/live");
const readJsonl = (f) => fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));

const sample = readJsonl(path.join(ROOT, "data/eval/sim/sample.jsonl"));
const answers = Object.fromEntries(readJsonl(path.join(LIVE, "answers.jsonl")).map((a) => [a.id, a]));
const grades = Object.fromEntries(
  fs
    .readdirSync(path.join(LIVE, "grades"))
    .filter((f) => /^batch-\d+\.jsonl$/.test(f))
    .sort()
    .flatMap((f) => readJsonl(path.join(LIVE, "grades", f)))
    .map((g) => [g.id, g]),
);
const gold = {
  expertwritten: readJsonl(path.join(ROOT, "data/eval/expertwritten.jsonl")),
  simulated: readJsonl(path.join(ROOT, "data/eval/simulated.jsonl")),
};

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
const mean = (xs) => (xs.length ? Math.round((100 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 100 : null);
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const rows = sample.map((s) => ({ s, a: answers[s.id], g: grades[s.id] })).filter((r) => r.a && r.g);
function metrics(rs) {
  const n = rs.length;
  return {
    questions: n,
    mean_correctness_0_2: mean(rs.map((r) => r.g.correctness)),
    mean_completeness_0_2: mean(rs.map((r) => r.g.completeness)),
    fully_correct_pct: pct(rs.filter((r) => r.g.correctness === 2).length, n),
    correct_and_complete_pct: pct(rs.filter((r) => r.g.correctness === 2 && r.g.completeness === 2).length, n),
    wrong_answer_pct: pct(rs.filter((r) => r.g.correctness === 0).length, n),
    unsupported_claims_pct: pct(rs.filter((r) => r.g.unsupported).length, n),
    escalation_appropriate_pct: pct(rs.filter((r) => r.g.escalation_ok).length, n),
    escalated_pct: pct(rs.filter((r) => r.a.redirect_to_agent?.should_redirect).length, n),
    wording_issue_pct: pct(rs.filter((r) => r.g.wording_issue).length, n),
    expert_used_info_beyond_retrieved_pct: pct(rs.filter((r) => r.g.expert_beyond_kb).length, n),
  };
}
const by = (key) => {
  const out = {};
  for (const r of rows) (out[key(r)] ??= []).push(r);
  return Object.fromEntries(Object.entries(out).sort().map(([k, rs]) => [k, metrics(rs)]));
};

const sim = JSON.parse(fs.readFileSync(path.join(ROOT, "data/eval/results/simulation-summary.json"), "utf8"));
const costs = rows.map((r) => r.a.cost_usd).filter((c) => c != null);
const summary = {
  note: "Live run: the app's real /api/chat on Claude Haiku 5.5 (balanced handoff policy, demo account A12), same 100 questions as the offline simulation. Graded in a Claude Code session against the WixQA expert answers with the simulation's rubric plus wording_issue; no API judge. A person spot-checks 20 grades in data/eval/live/spot-check.md. Limit: graders saw the best chunk of the top 3 articles only (Claude sees up to 5 articles and all their matching chunks), so unsupported_claims_pct is a lower bound; claims that plausibly came from unseen chunks were not marked.",
  run: {
    model: "claude-haiku-5-5",
    answered: Object.keys(answers).length,
    graded: Object.keys(grades).length,
    missing_grades: sample.filter((s) => !grades[s.id]).map((s) => s.id),
    est_cost_usd: Math.round(costs.reduce((a, b) => a + b, 0) * 1000) / 1000,
    median_seconds: median(rows.map((r) => r.a.seconds).filter((x) => x != null)),
    replies_with_tools: rows.filter((r) => r.a.tools.length).length,
  },
  overall: metrics(rows),
  by_set: by((r) => r.s.set),
  by_retrieval: by((r) => (r.s.retrieval_hit_at_3 ? "right_article_in_top3" : "right_article_missed")),
  by_area: by((r) => r.s.area),
  vs_simulation: Object.fromEntries(
    ["fully_correct_pct", "correct_and_complete_pct", "wrong_answer_pct", "unsupported_claims_pct", "escalation_appropriate_pct", "escalated_pct"].map((k) => [
      k,
      { simulated: sim.overall[k], live: metrics(rows)[k] },
    ]),
  ),
  // Everything below full marks or flagged, for reading
  issues: rows
    .filter((r) => r.g.correctness < 2 || r.g.completeness < 2 || r.g.unsupported || !r.g.escalation_ok || r.g.wording_issue)
    .map((r) => ({
      id: r.s.id,
      area: r.s.area,
      correctness: r.g.correctness,
      completeness: r.g.completeness,
      unsupported: r.g.unsupported,
      escalation_ok: r.g.escalation_ok,
      wording_issue: !!r.g.wording_issue,
      retrieval_hit_at_3: r.s.retrieval_hit_at_3,
      note: r.g.note,
    })),
};
fs.writeFileSync(path.join(ROOT, "data/eval/results/answers-live-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);

// ---- Spot-check sheet: 10 answers graded fully correct (random) + up to 10 graded lower or flagged ----
let state = 20261207;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (xs) => xs.map((x) => [rand(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const flaggedIds = new Set(summary.issues.map((i) => i.id));
const flagged = shuffle(rows.filter((r) => flaggedIds.has(r.s.id))).slice(0, 10);
const clean = shuffle(rows.filter((r) => !flaggedIds.has(r.s.id))).slice(0, 20 - flagged.length);
const picks = [...flagged, ...clean].sort((a, b) => a.s.id.localeCompare(b.s.id));

const quote = (t) => t.trim().split("\n").map((l) => `> ${l}`).join("\n");
const gradeLine = (g) =>
  `correctness **${g.correctness}/2** · completeness **${g.completeness}/2**` +
  `${g.unsupported ? " · unsupported claim" : ""}${g.escalation_ok ? "" : " · wrong hand-off call"}${g.wording_issue ? " · wording issue" : ""}`;
const sheet = [
  "# Answer eval spot-check (20 of 100)",
  "",
  `Live Claude Haiku 5.5 answers from the app, graded in a Claude Code session. ${flagged.length} of these were graded below full marks or flagged; ${clean.length} were graded fully correct and picked at random. For each, tick whether you agree with the grade, and add a note if not.`,
  "",
  "Rubric: correctness 2 = agrees with the expert answer, 1 = partly right or minor error, 0 = wrong. Completeness 2 = covers the expert's key points (that the articles contain), 1 = some, 0 = misses the main point.",
  "",
  ...picks.flatMap(({ s, a, g }, i) => [
    `## ${i + 1}. ${s.id} (${s.area})`,
    "",
    `**Question:** ${s.question}`,
    "",
    "**Expert answer (WixQA):**",
    "",
    quote(gold[s.set][s.idx].answer),
    "",
    `**App answer**${a.redirect_to_agent?.should_redirect ? " (handed to a person)" : ""}${a.tools.length ? ` (tools: ${a.tools.map((t) => t.name).join(", ")})` : ""}**:**`,
    "",
    quote(a.response),
    "",
    `**Grade:** ${gradeLine(g)}`,
    "",
    `**Grader's note:** ${g.note}`,
    "",
    "**Your check:** [ ] agree  [ ] disagree  Note:",
    "",
    "---",
    "",
  ]),
].join("\n");
fs.writeFileSync(path.join(LIVE, "spot-check.md"), sheet);

console.log(JSON.stringify({ run: summary.run, overall: summary.overall, vs_simulation: summary.vs_simulation }, null, 2));
console.log(`\n${summary.issues.length} answers below full marks or flagged; spot-check sheet: data/eval/live/spot-check.md (${picks.length} answers)`);
