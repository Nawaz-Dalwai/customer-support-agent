# Support Agent for Wix (Concept)

An AI support chat that answers from the help center, checks the customer's own account with tools, hands off to a person when it should, and puts refunds behind a coded rule and human approval. Unofficial concept demo on public Wix help articles; not affiliated with or endorsed by Wix.

**Live demo:** https://customer-support-agent-coral.vercel.app · **Case study** (the decisions behind it): [`/case-study`](https://customer-support-agent-coral.vercel.app/case-study)

## Product brief

**Users.** Two roles, both playable in the demo, side by side:

- **Customer:** a small business owner stuck mid-task who wants steps, not article links.
- **Support team:** works the hand-offs, approves or rejects refunds, watches Insights and sets the hand-off policy.

**Problem.** Search returns articles; customers give up and contact paid support. The bot answers from the articles, reads the customer's own account when the answer depends on it, and hands off when it can't help or staff must decide.

**What the AI may do alone.** Answer, read the account, and *request* a refund for an eligible plan. It may not approve a refund, change an account or promise an outcome. Approval is a separate route the model has no tool for.

**Try it in two minutes.** The header has four one-click scenarios: a routine question, an account lookup, an eligible refund (then approve it in the support-team console) and an ineligible one.

## Results

Measured on Claude Haiku 5.5, the model visitors get, through the app's own `/api/chat` route. Full results in `data/eval/results/`.

| Area | Headline | Eval |
|---|---|---|
| **Answers (live)** | **90%** fully correct, 77% correct and complete, **0%** wrong, 97% right hand-off call (100 WixQA questions) | `answers-live-summary.json` |
| **Answers by search** | 93% fully correct when the right article was found, 64% when it wasn't (11 questions): search is the main lever | same |
| **Tools** | 39/40 cases pass; right tool 97.5%, valid arguments 100%, 2/2 tool failures handed off, 3/3 prompt injections ignored | `tools-summary.json` |
| **Refund approvals** | Rule correct on 20/20 seeded requests; 0 ineligible requests reached a person; 0 replies claimed approval | `approvals-summary.json` |
| **Hand-off (Balanced)** | 95% of needed hand-offs caught (20/21), 0% unneeded (0/27) | `escalation-balanced-summary.json` |
| **Search** | Right article reaches Claude 95% (10 chunks, 5 articles); follow-ups 97.5% with merged search vs 72.5% | `retrieval-summary.json`, `followups-summary.json` |

How the answer eval was graded: 100 questions (50 expert-written, 50 simulated) graded against the WixQA expert answers in a Claude Code session with a written rubric (no API judge, to keep within the $3 budget); a person spot-checks 20 grades (`data/eval/live/spot-check.md`). After reading the misses, a narrow prompt fix (no "our policy" wording, no guessing from unrelated articles) raised correct-and-complete on the 40 re-asked questions from 17 to 25 with the controls unchanged (`answers-live-recheck-summary.json`).

Caveats: 340 of the 500 help articles answer test questions directly, so search is easier than in production. Graders saw the top 3 articles while the bot saw up to 5, so the 4% "claim not in the articles" rate is a lower bound. Small samples: read the gaps, not the decimals.

## How it works

```
Browser ─► /api/chat ─► Bedrock Retrieve (10 chunks → top 5 articles; follow-ups merge 2 searches)
                     ─► Claude loop, max 4 calls / 25 s:
                          tools: lookup_account · check_domain_status · check_refund_eligibility (read-only)
                                 request_refund_approval (creates a pending request, nothing else)
                        ─► structured reply: answer, mood, categories, hand-off flag, follow-ups
                     ─► per-step trace (search, each Claude call with tokens and cost, each tool call)
Support team ─► /api/approvals (approve / reject) · /api/tickets (reply / resolve / not needed)
```

- **Agent loop.** Strict tool schemas; a failed tool is retried once, then the chat goes to a person rather than guess. The last allowed call has tools switched off, so every reply ends with an answer or a hand-off.
- **Refund rule** (`app/lib/refund-rule.ts`): Premium plan, bought or renewed 14 days ago or less, not already refunded, at most one refund in 12 months. A made-up demo rule, labelled as such in the UI. Disputes about a charge go to a person, not to Approvals.
- **Sandbox.** Each browser gets its own sandbox (cookie, 7 days) for refund requests, tickets and the audit log, so visitors never see each other's data. Two demo accounts: A12 (eligible) and A14 (not).
- **Trace.** "How this answer was made" under each reply lists every step in order with its time, and each Claude call's tokens and cost.

## Support-team console

- **Queue:** hand-offs with the reason, priority, transcript and steps already tried; reply, resolve or mark "didn't need a person". The customer sees the reply in their chat.
- **Approvals:** pending refund requests with the rule's checks; approve or reject with a reason. Approving re-checks the rule. Every action is in the audit log. Demo only: no money moves.
- **Insights:** resolved %, hand-off %, unneeded hand-offs, reply time and cost per reply; tools that worked first time, refunds passing the rule and the team's decisions; where it struggles by category; each hand-off policy in real use next to its eval numbers. Visitors see labelled sample data; live data is owner-only.
- **Settings:** the hand-off policy, with its measured trade-off, and the refund rule (read-only).

### Hand-off policy

| Policy | Needed hand-offs caught | Unneeded hand-offs |
|---|---|---|
| Cautious | 100% (21/21) | 26% (7/27) |
| Balanced (default) | 95% (20/21) | 0% (0/27) |
| Resolve-first | 71% (15/21) | 0% (0/27) |

48 hand-labelled conversations with the account tools on (`npm run eval:escalation -- --levels cautious,balanced,resolve_first`). Labels follow Balanced's rules, so Resolve-first's misses are the questions it is told to answer instead.

## Feedback and self-review

Answers ask **"Did this fix it?"** (tick boxes on numbered steps; **Still stuck** asks why and offers **Try again** or a person). Hand-off replies offer **Didn't need a person?** Each reply is logged for 30 days with its trace, outcome and any refund decision.

Once a month (Vercel Cron) the app reviews its own failures: up to 25 problem replies, re-searched and grouped, are sent to Claude Sonnet 5.5, which proposes fixes (article to extend, prompt wording to change). Fixes are proposals only: the owner approves them on `/insights` and applies them by hand.

## Cost and limits

- **About $0.002 per question on Haiku** (live eval average, Claude plus one $0.001 knowledge-base search). A refund conversation with three Claude calls is about $0.0034. Rates in `app/lib/pricing.ts` (list prices, no prompt caching).
- **$3 a month Claude spend limit.** When it is reached the chat says so and pauses until the 1st. Visitors: Haiku only, 500 characters, 10 questions, 3 hand-offs and 3 refund requests per IP per 24 h; rate limiter down = requests refused.
- **Payment safety.** No route or tool can move money; the demo never asks for or stores payment details.
- AWS: the app user may only call `bedrock:Retrieve` on one knowledge base; $5/month budget alert in the stack.

## Run and test

```bash
npm install
cp .env.local.example .env.local    # Anthropic key, AWS keys and KB id, Upstash, SITE_PASSWORD
npm run dev
npm run test:unit                   # rule, approvals, tools, queue, traces
npm run eval:tools | eval:approvals | eval:escalation | eval:answers   # need the app running; BASE_URL to override
```

Owner sign-in at `/owner` (`SITE_PASSWORD`) unlocks other models, live Insights and test hooks.

## Tech stack

| Part | What's used |
|---|---|
| App | Next.js 15, React 19, Tailwind, TypeScript |
| AI | Claude Haiku/Sonnet/Opus 5.5 (`messages.parse` + Zod, strict tools) |
| Search | Bedrock Managed Knowledge Base (S3), `infra/knowledge-base.yaml` (CloudFormation) |
| State | Upstash Redis (limits, reply records, sandboxes); in-memory locally |
| Host | Vercel |

## Layout

```
app/api/{chat,approvals,tickets,handoff,feedback,insights,review,session}/   server routes
app/case-study/  app/insights/                     pages
app/lib/          agent tools, refund rule, approvals, sandbox, queue, traces, prompt, pricing, self-review
components/       workspace (customer chat + support-team console), insights view
data/{kb,eval}/   help articles, eval sets and results
scripts/          evals and sample-data builders
tests/            unit tests
PRODUCT_SPEC.md   what v2 decided, and why
```

## Credits

[Anthropic quickstart](https://github.com/anthropics/claude-quickstarts); WixQA (Cohen et al., [arXiv:2505.08643](https://arxiv.org/abs/2505.08643)), see `data/README.md`.
