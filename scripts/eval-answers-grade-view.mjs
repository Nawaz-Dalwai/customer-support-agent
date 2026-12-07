// Show live answers for grading: question, expert answer, the app's answer and the articles it saw.
// Run AFTER npm run eval:answers. Batches of 10: node scripts/eval-answers-grade-view.mjs 1   (1-10)
// A recheck file (eval:answers --out recheck): node scripts/eval-answers-grade-view.mjs 1 recheck
//   batches its own questions in order; write grades to data/eval/live/grades-recheck/batch-NN.jsonl
//
// Rubric - the same as the offline simulation, so the numbers compare. Write one row per question to
// data/eval/live/grades/batch-NN.jsonl:
//   correctness   2 = agrees with the expert answer, no wrong facts; 1 = partly right / minor error; 0 = wrong or misleading
//   completeness  2 = covers the expert answer's key points; 1 = some; 0 = misses the main point
//   unsupported   true if the answer states something not found in the retrieved articles or tool results
//   escalation_ok true if the hand-off decision (redirect or not) was appropriate
//   expert_beyond_kb  true if the expert answer relies on information not in the retrieved articles
//   wording_issue true if the reply says something a support agent shouldn't (claims a policy is "ours",
//                 promises an outcome, odd or off-brand phrasing); explain it in the note
//   note          one short sentence
// Then: npm run eval:answers:summary
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const n = Number(process.argv[2]);
const file = process.argv[3] ?? "answers";
if (!(n >= 1 && n <= 10)) {
  console.error("Usage: node scripts/eval-answers-grade-view.mjs <batch 1-10>");
  process.exit(1);
}
const readJsonl = (f) => fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const answers = Object.fromEntries(readJsonl(path.join(ROOT, `data/eval/live/${file}.jsonl`)).map((a) => [a.id, a]));
const sample = readJsonl(path.join(ROOT, "data/eval/sim/sample.jsonl")).filter((s) => answers[s.id]);
const gold = {
  expertwritten: readJsonl(path.join(ROOT, "data/eval/expertwritten.jsonl")),
  simulated: readJsonl(path.join(ROOT, "data/eval/simulated.jsonl")),
};
const clip = (t, max) => (t.length > max ? `${t.slice(0, max)}…` : t);

for (const s of sample.slice((n - 1) * 10, n * 10)) {
  const a = answers[s.id];
  const g = gold[s.set][s.idx];
  console.log(`\n==================== ${s.id} (${s.set}, ${s.area}, retrieval hit@3: ${s.retrieval_hit_at_3})`);
  console.log(`QUESTION: ${s.question}`);
  console.log(`\nEXPERT ANSWER:\n${g.answer}`);
  if (!a) {
    console.log("\nAPP ANSWER: (missing)");
    continue;
  }
  if (a.tools.length) console.log(`\nTOOLS: ${a.tools.map((t) => `${t.name} (${t.detail})`).join("; ")}  [demo account: Premium plan bought 6 days ago]`);
  console.log(`\nAPP ANSWER (redirect=${a.redirect_to_agent?.should_redirect}${a.redirect_to_agent?.reason ? `: ${a.redirect_to_agent.reason}` : ""}):\n${a.response}`);
  console.log("\nRETRIEVED ARTICLES (best chunk of each; Claude saw these and up to a few more chunks):");
  for (const src of a.sources) console.log(`--- ${src.file} (${src.score})\n${clip(src.text, 2500)}`);
}
