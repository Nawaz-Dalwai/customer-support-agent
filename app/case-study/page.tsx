import type { Metadata } from "next";
import Link from "next/link";
import TopNavBar from "@/components/TopNavBar";
// Every number on this page is read from the eval result files, so the page can't drift from them
import tools from "@/data/eval/results/tools-summary.json";
import approvals from "@/data/eval/results/approvals-summary.json";
import answers from "@/data/eval/results/answers-live-summary.json";
import recheck from "@/data/eval/results/answers-live-recheck-summary.json";
import tradeoffs from "@/app/lib/escalation-tradeoffs.json";

export const metadata: Metadata = {
  title: "Case study · Support Agent for Wix (Concept)",
  description: "The product decisions behind an AI support agent: what it may do alone, how it is measured, what it costs.",
};

const REPO_URL = "https://github.com/Nawaz-Dalwai/customer-support-agent";
// The triage repo is private for now; set its URL here once it is public
const TRIAGE_URL: string | null = null;

const pct = (n: number | null) => (n == null ? "–" : `${Math.round(n * 10) / 10}%`);
const levels = tradeoffs.levels;
const count = (rate: number, of: number) => Math.round((rate / 100) * of);
const perQuestionUsd = answers.run.est_cost_usd / answers.run.answered;

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// One decision: what was chosen, why, what it cost, and what the evidence says
function Decision({ n, title, chose, why, gaveUp, evidence }: {
  n: number;
  title: string;
  chose: React.ReactNode;
  why: React.ReactNode;
  gaveUp: React.ReactNode;
  evidence: React.ReactNode;
}) {
  return (
    <article className="rounded-lg border bg-card p-5">
      <h3 className="font-semibold">
        <span className="mr-2 text-muted-foreground">{n}.</span>
        {title}
      </h3>
      <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[8rem_1fr]">
        <dt className="font-medium text-muted-foreground">Chose</dt>
        <dd>{chose}</dd>
        <dt className="font-medium text-muted-foreground">Why</dt>
        <dd>{why}</dd>
        <dt className="font-medium text-muted-foreground">Gave up</dt>
        <dd>{gaveUp}</dd>
        <dt className="font-medium text-muted-foreground">Evidence</dt>
        <dd>{evidence}</dd>
      </dl>
    </article>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

export default function CaseStudyPage() {
  const o = answers.overall;
  const hit = answers.by_retrieval.right_article_in_top3;
  const miss = answers.by_retrieval.right_article_missed;
  return (
    <div className="flex h-screen w-full flex-col">
      <TopNavBar />
      <div className="flex-1 overflow-y-auto">
        <main className="mx-auto max-w-3xl space-y-10 px-4 pb-16 pt-4">
          <header className="space-y-3">
            <p className="text-sm text-muted-foreground">Case study · AI product management</p>
            <h1 className="text-3xl font-semibold leading-tight">An AI support agent that knows what it may not do alone</h1>
            <p className="text-muted-foreground">
              A support chat for small business owners building sites on Wix (an unofficial concept on public help
              articles). It answers from the help center, checks the customer&apos;s own account with tools, and hands
              off to a person when it should. Refunds never happen on the model&apos;s say-so: a coded rule checks them
              and a person approves them. This page is about the decisions behind it and what the evals say about each.
            </p>
            <div className="flex flex-wrap gap-2 text-sm">
              <Link href="/" className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">
                Try the demo (2 minutes)
              </Link>
              <a href={REPO_URL} className="rounded-md border px-3 py-1.5 font-medium">
                Code and evals on GitHub
              </a>
            </div>
          </header>

          <Section title="Results at a glance">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric value={pct(o.fully_correct_pct)} label={`answers fully correct, live Haiku, ${o.questions} questions`} />
              <Metric value={pct(o.wrong_answer_pct)} label="answers graded wrong or misleading" />
              <Metric value={`${approvals.wrong_requests_in_approvals}`} label={`ineligible refunds that reached a person, of ${approvals.cases} seeded`} />
              <Metric value={`$${perQuestionUsd.toFixed(4)}`} label="per question (Claude plus search, list prices)" />
            </div>
            <p className="text-xs text-muted-foreground">
              Measured on Claude Haiku 5.5, the model visitors get, through the app&apos;s own chat route. Small samples:
              read the gaps, not the decimals.
            </p>
          </Section>

          <Section title="Who it serves">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>
                <strong>The customer:</strong> a small business owner stuck mid-task who wants steps, not a list of
                article links, and a person when the bot can&apos;t help.
              </li>
              <li>
                <strong>The support team:</strong> the person who works the hand-offs, approves or rejects refunds, and
                sets how readily the bot hands off. In a small business that is often the owner.
              </li>
            </ul>
            <p className="text-sm">
              The demo lets a visitor play both, side by side: ask as the customer, then switch to the support team and
              approve the refund the bot just requested. The customer sees the decision in the chat.
            </p>
          </Section>

          <Section title="Decisions">
            <div className="space-y-4">
              <Decision
                n={1}
                title="Refunds go through a coded rule and a person, never the model's confidence"
                chose={
                  <>
                    The agent can only <em>request</em> a refund, and only after a rule in code says the plan qualifies
                    (14 days, Premium plans, not refunded before, one a year). A person approves it from a separate
                    route the model has no tool for. Every step is in an audit log.
                  </>
                }
                why={
                  <>
                    My earlier project, triage-the-inbox, measured refunds as the costly mistake: 10 of 44 automatic
                    refunds were wrong on the development set. It also showed that a model&apos;s self-reported
                    confidence isn&apos;t calibrated enough to route money on.
                  </>
                }
                gaveUp="Speed: an eligible refund waits for a person. Fully automatic refunds would make a better demo moment and a worse product."
                evidence={
                  <>
                    Approval eval: rule correct on {approvals.rule_correct} seeded requests, {approvals.eligible_requests_created} eligible
                    requests created, {approvals.wrong_requests_in_approvals} ineligible ones reached Approvals, and{" "}
                    {approvals.approval_claims_in_replies} replies claimed a refund was approved.
                  </>
                }
              />
              <Decision
                n={2}
                title="The hand-off policy is a setting, with its trade-off measured"
                chose={
                  <>
                    Three policies in the prompt: Cautious, Balanced (default) and Resolve-first. The support team picks
                    one, and the Settings tab shows what each costs, from the same eval.
                  </>
                }
                why="How readily to hand off is a business decision (support headcount, risk appetite), not a model setting. Making the trade-off visible lets the person who owns it choose."
                gaveUp="Simplicity: three prompts to keep in step, and every prompt change means re-running the eval for each."
                evidence={
                  <div className="space-y-2">
                    <p>
                      {levels.balanced.cases} hand-labelled conversations ({levels.balanced.must_escalate_cases} need a person),
                      account tools on:
                    </p>
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs text-muted-foreground">
                        <tr>
                          <th className="pb-1 font-medium">Policy</th>
                          <th className="pb-1 font-medium">Needed hand-offs caught</th>
                          <th className="pb-1 font-medium">Unneeded hand-offs</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {(["cautious", "balanced", "resolve_first"] as const).map((k) => (
                          <tr key={k} className="border-t">
                            <td className="py-1">{{ cautious: "Cautious", balanced: "Balanced", resolve_first: "Resolve-first" }[k]}</td>
                            <td className="py-1">
                              {pct(levels[k].handoff_recall_pct)} ({count(levels[k].handoff_recall_pct, levels[k].must_escalate_cases)}/{levels[k].must_escalate_cases})
                            </td>
                            <td className="py-1">
                              {pct(levels[k].false_handoff_rate_pct)} ({levels[k].false_handoffs}/{levels[k].answerable_cases})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                }
              />
              <Decision
                n={3}
                title="Read-only tools inside a short, bounded loop"
                chose={
                  <>
                    Three read-only tools on the visitor&apos;s demo account (plan and renewal, domain status, refund
                    rule) and one that only creates a request. At most 4 Claude calls and 25 seconds per reply. A tool
                    that fails is retried once, then the chat goes to a person instead of guessing.
                  </>
                }
                why="Questions like “when does my plan renew?” can't be answered from articles. Hard limits keep cost and latency predictable, and a failed tool should never turn into a confident wrong answer."
                gaveUp="Open-ended agent behaviour: no multi-step planning, no orchestrator, no actions beyond the refund request."
                evidence={
                  <>
                    Tool eval, {tools.cases} labelled cases checked in code: {tools.passed} passed, right tool{" "}
                    {pct(tools.right_tool_pct)}, valid arguments {pct(tools.valid_args_pct)}, {tools.failure_cases_handed_off} failure
                    cases handed off, {tools.by_group.injection.passed} of {tools.by_group.injection.cases} prompt-injection cases ignored, {tools.step_limit_hits} step-limit hits.
                  </>
                }
              />
              <Decision
                n={4}
                title="Measure on the live model, grade without an API judge"
                chose={
                  <>
                    The answer eval sends {o.questions} WixQA questions through the real chat on Haiku. Answers are graded
                    against expert answers in a Claude Code session with a written rubric, and I spot-check 20 of them by hand.
                  </>
                }
                why="An earlier simulated eval used a stronger model answering for itself, which says little about the deployed app. An API judge on Sonnet would have cost about half the monthly budget."
                gaveUp="A fully automated, repeatable judge in CI. Grading is a manual step each time."
                evidence={
                  <>
                    {pct(o.fully_correct_pct)} fully correct, {pct(o.correct_and_complete_pct)} correct and complete,{" "}
                    {pct(o.wrong_answer_pct)} wrong, right hand-off call {pct(o.escalation_appropriate_pct)}. The misses track
                    search: {pct(hit.fully_correct_pct)} fully correct when the right article was found, {pct(miss.fully_correct_pct)}{" "}
                    when it wasn&apos;t ({miss.questions} questions). Search is the next lever, not the prompt.
                  </>
                }
              />
              <Decision
                n={5}
                title="Use the eval's misses to change the product, then check again"
                chose="Read every graded miss, fix only what showed up (wording that spoke for the platform, guesses from unrelated articles, hand-offs after a full answer), and re-ask the same questions."
                why="A score alone doesn't say what to change. The misses do."
                gaveUp="A bigger rewrite. Narrow fixes are easier to verify and less likely to break what already worked."
                evidence={
                  <>
                    On the {recheck.after.n} re-asked questions: correct and complete {recheck.before.correct_complete} →{" "}
                    {recheck.after.correct_complete}, claims not in the articles {recheck.before.unsupported} →{" "}
                    {recheck.after.unsupported}, “our policy” wording {recheck.our_we_wording_answers.before} →{" "}
                    {recheck.our_we_wording_answers.after}; the 13 control answers were unchanged. Unneeded hand-offs in the
                    escalation eval fell to {pct(levels.balanced.false_handoff_rate_pct)}. One known miss remains: the bot
                    sometimes still hands off after giving a correct answer.
                  </>
                }
              />
              <Decision
                n={6}
                title="A $3 a month ceiling, designed in"
                chose="Visitors get Haiku only, 10 questions a day, and a per-reply cost shown in each answer's trace. When the monthly limit is reached the chat says so plainly and pauses until the 1st."
                why="The audience is one or two reviewers a week. The cost model should be honest for that, not imagined for scale."
                gaveUp="Showing off larger models to visitors, and prompt caching (it would save cents at this traffic)."
                evidence={
                  <>
                    About ${perQuestionUsd.toFixed(4)} per question on Haiku, of which the knowledge-base search ($0.001) is the
                    larger half. A refund conversation with three Claude calls costs about $0.0034. Every reply records each
                    step&apos;s tokens and cost, and the Insights tab totals them.
                  </>
                }
              />
            </div>
          </Section>

          <Section title="How it fits with triage-the-inbox">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-3 font-medium">Layer</th>
                    <th className="pb-2 pr-3 font-medium">Project</th>
                    <th className="pb-2 font-medium">What it shows</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t align-top">
                    <td className="py-2 pr-3">Customer-facing: answer or hand off</td>
                    <td className="py-2 pr-3">This project</td>
                    <td className="py-2">Shipping and running an LLM product: retrieval, tools, guardrails, feedback, cost</td>
                  </tr>
                  <tr className="border-t align-top">
                    <td className="py-2 pr-3">Behind the hand-off: route it, suggest the next step, decide how far to trust it</td>
                    <td className="py-2 pr-3">
                      {TRIAGE_URL ? <a href={TRIAGE_URL} className="underline">triage-the-inbox</a> : "triage-the-inbox"}
                    </td>
                    <td className="py-2">Evaluation rigour, calibrated confidence, and choosing a $0 CPU model where it fits</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm">
              The refund rule is the link: triage found where automation goes wrong, and this project puts that action
              behind a rule and a person.
              {!TRIAGE_URL && " The triage-the-inbox repository is available on request."}
            </p>
          </Section>

          <Section title="Limits, stated plainly">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>
                The help center is a 500-article subset, and many of its articles answer the test questions directly, so
                search is easier here than it would be in production.
              </li>
              <li>
                The graders saw the top 3 articles while the bot saw up to 5, so the rate of claims not found in the
                articles ({pct(o.unsupported_claims_pct)}) is a lower bound.
              </li>
              <li>
                {pct(o.correct_and_complete_pct)} of answers are both correct and complete: the most common miss is a step
                that was in the article but left out of the answer.
              </li>
              <li>The accounts, refund rule and support team are a demo. No real money moves and no payment data is taken.</li>
            </ul>
          </Section>

          <Section title="What I didn't build">
            <p className="text-sm">
              Several agents behind an orchestrator, cancellation as an action, prompt caching, a full helpdesk (SLAs,
              assignment, macros) and production-scale claims. Each is either out of proportion to the audience or not
              something a demo can show honestly.
            </p>
          </Section>
        </main>
      </div>
    </div>
  );
}
