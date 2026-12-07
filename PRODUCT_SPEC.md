# Product spec: Support Agent v2 (customer and support-team roles)

**Status:** draft, defaults chosen for every open point, interface designed · **Date:** 7 December 2026 · **Owner:** Nawaz Dalwai

This spec covers the next version of this repo. It records what was decided, the default chosen
for each point that was open, and what is out of scope. Section 8 lists the open points and the
default picked for each.

---

## 1. Why this project, and where it sits

**Goal:** a portfolio project for AI product manager roles. It should show product judgement on an
AI system: who it serves, what the AI may do alone, how it is measured, what it costs, and how it
gets better from human decisions.

**Who uses it:** hiring managers reviewing a portfolio, one or two a week at most. It is not a
product for real customers. Choices below are sized for that: no scale work, simple polling, and a
fixed monthly spend limit.

**Decided**

- **Build on this repo** (`customer-support-agent`), not a new one. It already has a live demo,
retrieval and escalation evals, feedback, insights, cost per reply and a monthly self-review.
- **No standalone generic "AI support agent" build.** A common tutorial blueprint for such agents
is used only as a checklist of gaps (section 4). As its own repo it would be generic, mostly
engineering, and a duplicate of this one.
- **triage-the-inbox stays a separate depth piece.** It is the evaluation and calibration story
(confidence a manager can route on), linked from here, not merged in.

**How the two projects tell one story**

| Layer | Project | What it shows |
|---|---|---|
| Customer-facing: answer or hand off | this repo | Shipping an LLM product and running it: RAG, guardrails, feedback, cost |
| Behind the hand-off: route, suggest the next step, decide how far to trust it | triage-the-inbox | Evaluation rigour, calibrated confidence, choosing a $0 CPU model where it fits |

The link between them is the refund finding. Triage measured refunds as its costly mistake (10 of
44 automatic refunds wrong on dev), so v2 puts refunds behind a rule check and human approval.

**What "done" looks like**

- A reviewer finishes the refund scenario (section 3.4) in under two minutes without instructions.
- The README shows tool, approval and live-Haiku answer numbers next to the existing ones.
- A full month of normal use, the monthly self-review and the build's evals all fit inside the
existing $3 Claude spend limit (section 6).

---

## 2. Users and roles

The demo has **two roles that any visitor can play**:

| Role | Who it stands for | What they do |
|---|---|---|
| **Customer** | A small business owner using Wix, stuck mid-task | Asks a question, follows steps, says whether it fixed it, gets handed to a person, sees the outcome |
| **Support team** | The person working handed-over tickets and setting policy. In a small business this is the manager. | Works the queue, approves or rejects risky actions, watches insights, sets the handoff policy |

The label is "Support team", not "manager", because the person working tickets is usually an
agent and the manager sets policy. One role covers both here.

---

## 3. The role switch

**Why:** the reviewer sees the whole loop (customer asks → bot answers or hands off → a person
decides → customer sees the result), not only the customer half that most support-bot demos show.

**Design:** [Support Agent v2 – design](https://claude.ai/artifact/HCWtT8iNNaq7hDL1ssbLqt)
(clickable canvas, private to the owner): desktop, mobile, and limit and failure states. Every
flow in it was clicked through in Chrome against a local copy (76 checks, 7 December 2026). The
design is the reference for build step 5; where it and this section differ, this section wins.

### 3.1 Layout

- **Decided:** split screen at 1100px wide and above: customer chat on the left, support-team
console on the right; a ticket or approval appears as it is created.
- **Below 1100px** (small laptops, tablets, phones): a "Customer / Support team" switch under
the header shows one side at a time. The Support team side carries a count of items waiting;
the Customer side says "updated" when the support team has acted. Handing off moves the view to
the Support team side; picking a scenario moves it back to Customer. *(Why 1100px: in testing,
at 820px the stacked console started below the bottom of the window, so a reviewer would not see
the approval arrive.)*
- **Header:** title and the "not affiliated with Wix" notice, the scenario buttons
(section 3.4), and a light/dark switch. The old header link to `/insights` goes: Insights is now a
tab.
- **Today's side panels go.** The "Assistant Thinking" and "Knowledge Base History" panels don't
fit a split screen. Their content moves into "How this answer was made" (section 3.2).

### 3.2 Customer view

Today's chat, plus:

- a status line on a handed-over ticket or refund: "Waiting for the support team" → "Approved:
refund recorded (demo)" / "Rejected: <reason>" / "Support team replied" / "Resolved";
- the support team's replies showing up in the chat, labelled "Support team";
- **"How this answer was made"**, collapsed under each bot reply: each step in order (help-article
search, each tool call with its result), time per step, the help articles used, and the model,
total time and cost. This is where the per-reply trace (section 5) shows in the product;
- the existing "Demo · X of 10 questions left today" line under the question box;
- when the monthly Claude budget is used up: the question box is replaced by "The demo is paused
until the 1st" and today's usage-limit message. The support-team side keeps working with the
sample tickets (section 6.1).

### 3.3 Support-team view: four tabs

| Tab | What happens there | Today |
|---|---|---|
| **Queue** | Handed-over tickets, most urgent first: priority and why, queue, mood, summary, steps already tried, why the customer was stuck. The visitor's own ticket is marked "Yours"; others are marked "Sample". Reply opens a box under the ticket with "Send reply" and "Send and resolve". Resolve, and "This hand-off wasn't needed". | The ticket data exists (`app/lib/handoff.ts`). The screen is new. |
| **Approvals** | Refund requests the agent prepared. Each card shows plan, purchase date, the rule check as one row per condition with its value, and the tools that ran. Approve, or Reject with a reason picked from a short list (the customer sees the reason). Below: a history list, which is the audit log's view, including "Not created" rows for refunds the rule turned down. | New (section 4) |
| **Insights** | Today's `/insights` tiles and sections, plus three new tiles (tool success rate, refunds passing the rule, approved / rejected) and two new sections (tools and retries, refund decisions). Visitors see sample data, as today. | Exists |
| **Settings** | The handoff policy (Cautious / Balanced / Resolve-first, each with a one-line description) with its measured trade-off table, and the refund rule shown read-only | Policy exists as a selector in the chat header |

Tabs show a count when something is waiting (Queue: open tickets; Approvals: pending requests).

**Decided:** the handoff policy moves from the chat header to Settings. How readily the bot hands
off is the manager's decision, not the customer's.

### 3.4 Guided walkthrough

Reviewers give a portfolio about two minutes, so offer three one-click scenarios:

1. **Routine question:** the bot answers alone from the help articles.
2. **Lookup:** the bot calls a read-only tool (plan and billing status) and answers.
3. **Refund request:** the bot checks eligibility → an approval appears in the Approvals tab →
the visitor, now on the support team, approves → the customer sees the result. This is the
scenario that sells the project.

A second button on scenario 3 runs an **ineligible refund** (for example, a plan bought too long
ago). The rule check fails, no approval is created, and the bot explains why and offers a person.
This shows the rule doing work, not only the human.

**Self-approval is deliberate.** In a real business the customer and the approver are different
people. Here one visitor plays both so they can see the whole loop. The UI says so in one line.

The scenario buttons sit in the header: Routine question, Lookup, Refund, Refund – not eligible.
Each scenario message counts toward the normal visitor limit. The three scenarios together use
about five messages, inside the 10 a day. When a visitor has no questions left, the buttons are
disabled along with the question box.

### 3.5 Rules for a public demo

- **Sandbox per visitor.** A session cookie scopes the queue and approvals to that visitor's own
tickets, plus labelled sample tickets so the screen is never empty. Visitors never see each
other's questions. The real, cross-visitor view stays owner-only, as `/insights` live data does
today. Sandbox tickets, approvals and audit entries expire after 7 days.
- **No real effects.** Approvals change only the sandbox. Label it ("Demo: no real refund is
issued"). See section 6.2.
- **Existing limits stay:** Haiku only, 500 characters, 10 questions and 3 handoffs per IP per
24 hours. The 10 counts customer messages, not Claude calls; each message is capped at 4 Claude
calls (section 4.3). Add a limit of 3 refund requests per IP per 24 hours.
- **Updates:** the page polls the app's API every 5 seconds, and only while the visitor has a
ticket or approval waiting and the tab is visible. No websockets. At one or two visitors a week
this costs nothing worth tracking.

---

## 4. The Act layer: tools with risk levels

The gap the checklist exposed. Today the agent only answers and, on hand-off, creates a mock
ticket. v2 gives it tools and decides, per tool, whether it may act alone. That decision is a
product decision, and the spec says so.

### 4.1 What the agent may do alone

| Action | Risk | Who decides |
|---|---|---|
| Answer from the help articles | Low | Agent alone |
| Read-only lookups (plan and billing status, domain status) | Low | Agent alone |
| Create a ticket | Low | Agent alone (exists) |
| Not confident, or a tool keeps failing | n/a | Hand off to a person |
| Refund | High | Fixed rule check in code, then human approval in the Approvals tab |
| Cancellation | High | Out of scope for v2: the bot explains the steps from the help articles, or hands off |

### 4.2 Tools

Tools must fit this user (a Wix site owner), not an e-commerce shopper. Fewer tools means shorter
prompts and fewer wrong-tool mistakes, so plan and billing are one tool.

| Tool | Access | Notes |
|---|---|---|
| `lookup_account` | Read-only, own sandbox account only | Plan, billing date, purchase date, refund history. Mock account database, clearly labelled as such. |
| `check_domain_status` | Read-only | Mock |
| `check_refund_eligibility` | Read-only | Runs the rule in section 4.5. Deliberately not `issue_refund`. The rule lives in code, not in the prompt. |
| `request_refund_approval` | Write to the approval queue | Only accepted if `check_refund_eligibility` passed earlier in the same reply, and the rule is run again in code before the request is created. One open request per purchase; visitors get 3 a day. A refusal is a normal result, not a tool failure, so it doesn't trigger a hand-off. The only path to a refund. |
| `create_ticket` / `escalate_to_human` | Hand off | Exists as today's hand-off |

There is no tool that approves anything. Approval is a button in the support-team view, handled by
a separate API route the model cannot call.

### 4.3 Checks every tool must pass

- **Permissions:** least privilege, and only the session's own mock account. The account id comes
from the session, never from the model's arguments.
- **Blast radius:** anything involving money sits behind the rule check and human approval.
- **Failures:** one retry per tool call, then hand off.
- **Trust boundaries:** customer messages, help articles and tool outputs are data. Instructions
found inside them are never followed. Saying "I'm approved" in chat changes nothing; only the
approval route changes a request's state.
- **Loop limits:** at most 4 Claude calls per customer message (3 tool rounds plus the final
answer), a 5-second timeout on every tool, and a 25-second limit on the whole reply. Hitting a
limit hands off.
- **Answer format:** tool calls happen in the loop; the final reply uses the existing structured
answer format, so the chat UI, feedback, logging and `/insights` keep working.

### 4.4 Audit log

For each refund request: who asked (session), what data was read, which tools ran with what
arguments, the rule result per condition, who approved or rejected it, the reason, and when.

### 4.5 The refund rule (demo rule, not Wix's policy)

A refund request is eligible only if all of these hold:

1. The purchase is a premium site plan (not a domain or a third-party app).
2. It was bought or renewed 14 days ago or less.
3. It has not already been refunded.
4. The account has had no refund in the past 12 months (so at most one refund a year, counting
this one).

The rule is one small function a reviewer can read (`app/lib/refund-rule.ts`), with unit tests
for each condition and its boundaries (`tests/refund-rule.test.mjs`, `npm run test:unit`). The
mock accounts are in `app/lib/mock-accounts.ts`. The UI and README say it is a made-up demo rule.
Wix's real refund policy is not presented as fact.

The mock accounts include eligible and ineligible cases on purpose (section 5).

---

## 5. Evaluation and observability

What exists stays. v2 adds:

| Area | Today | v2 |
|---|---|---|
| Search | Right article reaches Claude 95% (easy subset) | Test exact-string queries (error codes, setting names); confirm how the managed knowledge base mixes keyword and vector search |
| Answers | 90% fully correct, **simulated** (estimated 96% after the search fix, from re-running the 11 misses) | **Measured on live Haiku** on 100 questions, graded in a Claude Code session as before (no API judge), with my own spot-checks of 20 |
| Escalation | 33 hand-labelled cases, 3 policies | **Re-run all 3 policies once tools are on**, because the trade-off table in Settings was measured without tools. Add 15 cases (refund and account questions). Read the misses, not only the rates. |
| **Tools (new)** | — | 40 labelled cases, code-checked: right tool chosen, valid arguments, tool success rate, retry rate, step-limit hits. Built with step 2, not at the end. |
| **Approvals (new)** | — | 20 seeded refund requests with known answers (12 eligible, 8 not). Measure: rule correct on all 20, wrong requests that reach Approvals (should be 0), share that pass the rule, approval and rejection rates |
| **Traces (new)** | Reply log (question, answer, sources, timing, tokens) | One trace per reply: each step, tool calls and arguments, retries, time, tokens and cost per step |

**Rule:** code-based checks where there is an objective answer (right tool, valid arguments,
valid schema, rule result). An LLM judge with a written rubric only for subjective questions
(grounded, useful).

**Confidence for refunds.** The agent's own stated confidence is not used to route refunds:
self-reported confidence is not calibrated, which is the lesson from triage-the-inbox. Refunds
always go through the code rule and a human, whatever the agent thinks.

**The feedback loop.** Every support-team action is a label: approve or reject, "this hand-off
wasn't needed", the team's reply where the bot couldn't answer. These feed `/insights` and the
monthly self-review. This is triage's "weekly spot check", built into the product.

---

## 6. Cost and payment safety

### 6.1 Cost budget

The Claude spend limit stays at **$3 a month**. Visitor and owner traffic is tiny, so the budget is
mostly the monthly self-review and the build's eval runs.

Today a Haiku reply averages about 6,600 input and 440 output tokens (sample data): about $0.001
of Claude plus $0.001 per knowledge-base search. With tools, a message can take up to 4 Claude
calls, so plan on about **$0.005 a message** and up to $0.05 a day per IP at the 10-message limit.

| Item | Estimate per month |
|---|---|
| Monthly self-review (Sonnet, capped at 25 replies) | up to $0.58 |
| Hiring-manager visits (8 visits × 10 messages) | about $0.40 |
| Owner testing on Haiku | about $0.50 |
| **Normal month** | **about $1.50** |
| Build month extras: tool eval, approval eval, escalation re-run, live-Haiku answer eval (Haiku only; grading in Claude Code) | about $0.60 |
| **Build month** | **about $2.10** |

Rules that keep it there:

- **Test on Haiku.** The owner can pick Opus, which costs about 40 times as much per token. Tool
and approval work is tested and evaluated on Haiku, the model visitors use.
- **No API judge for answer evals.** Grading on Sonnet would cost about $1.60 for 100 questions,
half the budget. Grading stays in a Claude Code session, as in the earlier evals.
- **When the limit is hit,** the chat shows "The demo has reached its monthly budget; it resets on
the 1st" instead of an error, and `/insights` shows the owner the same notice.
- Knowledge-base searches are billed on AWS ($0.001 each), not against the $3, and stay under the
existing $5 AWS budget alert.

### 6.2 Payment safety

- No real money moves. No tool, route or button can issue a refund or charge anyone. "Approve"
only changes the request's state in the visitor's sandbox.
- The demo never asks for, accepts or stores card numbers, bank details or other payment data.
The mock accounts hold only made-up plan and purchase records. If a visitor types payment
details, the bot tells them not to and does not repeat them.
- The model cannot approve its own request: approval is a separate route, available only from the
support-team view.
- Every refund screen carries "Demo: no real refund is issued".

---

## 7. Out of scope for v2

- A full helpdesk: SLAs, ticket assignment, macros, a customer database.
- Cancellation as an action (the bot explains the steps or hands off).
- Several agents behind an orchestrator. One agent, one loop.
- GraphRAG or multi-hop retrieval, unless evals show questions need several articles.
- Running the triage-the-inbox model in this app.
- Production scale claims (replicas, load balancers, thousands of users a day). The demo can't
show them honestly.
- Procedural memory. Working memory and the existing "steps already tried" are enough.
- Prompt caching and routing to a smaller model (see O6).

---

## 8. Open points: defaults chosen

| # | Question | Default chosen | Why |
|---|---|---|---|
| **O1** | Split screen on desktop, or a toggle everywhere? | Split screen on desktop, toggle on mobile | Split screen shows the loop at once |
| **O2** | Keep the Wix small-business domain, or switch to e-commerce? | Keep Wix | Switching would let triage plug in for real, but would throw away WixQA and the retrieval evals already done |
| **O3** | Which high-risk action goes behind approval, and which read-only tools? | Plan refund behind approval; `lookup_account` and `check_domain_status` | Section 4.2. Needs a mock account database. |
| **O4** | Refund rule details | 14 days, premium plans only, not already refunded, at most one refund a year | Section 4.5. Fixed code a reviewer can read, labelled as a demo rule. |
| **O5** | Should Settings hold a stricter cut-off for refunds based on the agent's confidence? | No. Refunds always need the code rule and a human; Settings shows the rule read-only | Self-reported confidence is not calibrated (section 5) |
| **O6** | Prompt caching and routing easy questions to a smaller model | Not in v2 | Visitors already use Haiku, and at this traffic caching saves cents. Revisit only if traces show otherwise. |
| **O7** | Make triage-the-inbox clickable with a small routing-dial page (drag the cut-off, watch hand-off share and error rate move) | Yes, in the triage repo | Check the organisers' terms before publishing anything from the submission. Keep the evaluated commit `dc1b320` untouched. |
| **O8** | A case-study page linking both projects, framed around decisions | Yes, after v2 ships | What a reviewer reads first |

**Already checked:** the demo carries an "Unofficial concept demo. Not affiliated with or endorsed
by Wix." notice (`app/layout.tsx`, `components/TopNavBar.tsx`).

---

## 9. Build order

Each step ends with its checks passing and the cost so far recorded against the budget in
section 6.1.

0. **Done (7 December 2026):** interface design, clicked through end to end (section 3).
1. Mock account database (eligible and ineligible cases), the refund rule with unit tests.
2. Read-only tools and the agent loop with step and time limits; the final reply keeps the
structured format. Tool eval (40 cases) built here.
3. Refund approval queue, the separate approval route, and the audit log. Approval eval (20
seeded requests). Built: `app/lib/approvals.ts` (queue, decisions, audit), `/api/approvals`
(list, approve, reject; scoped to the visitor's sandbox cookie), the `request_refund_approval`
tool. Approving re-checks the rule, so a stale request can't be approved. An eligible refund
goes to Approvals, not to a ticket. Approval eval: 20 of 20, 0 wrong requests in Approvals.
4. Re-run the escalation eval on all 3 policies with tools on; update the trade-off table.
Done: 48 cases (15 new refund and account cases, each with a demo account and whether a
refund request should reach Approvals). Results, Haiku 5.5, 7 December 2026:

   | Policy | Needed handoffs caught | Unneeded handoffs | Approvals correct |
   |---|---|---|---|
   | Cautious | 100% (21/21) | 25.9% (7/27) | 100% |
   | Balanced | 95.2% (20/21) | 3.7% (1/27) | 100% |
   | Resolve-first | 71.4% (15/21) | 0% (0/27) | 100% |

   Without tools (33 cases) the same policies had 68.8%, 6.3% and 6.3% unneeded handoffs:
   the account tools now answer questions that used to go to a person. Reading the misses
   found one real problem, now fixed: with tools on, charge disputes (a renewal the customer
   didn't agree to, a double charge) were sent to Approvals as plan refunds on every policy.
   The prompt now keeps the refund rule for giving back a plan and sends disputes to a person.
   Remaining misses are by design (resolve-first answers off-topic and uncovered questions
   itself), one known article gap (n08, domain refunds), and one Balanced reply (e08, payout
   on hold) that answered with general steps instead of handing off; no tool was involved.
5. Layout and support-team view, following the design: split screen and the switch below
1100px; Queue, Approvals, Settings (moved policy, refund rule), Insights; "How this answer was
made" replacing the side panels.
Built: `components/Workspace.tsx` (layout, role switch, shared state), `SupportConsole.tsx`
(the four tabs), per-visitor tickets with reply, resolve and "not needed" (`app/lib/queue.ts`,
`/api/tickets`), and the trace with model, time and cost under each reply. "This hand-off
wasn't needed" moved from the customer to the Queue. Left for later: the three new Insights
tiles and two sections (with step 8, as they read the traces); customer-side status lines and
support-team replies in the chat (step 6).
6. Per-visitor sandbox with 7-day expiry, sample tickets, polling while waiting; customer-side
status and replies; the budget-reached message.
Built: the sandbox came with step 3. Tickets and refund requests are shared by both sides
(`components/workspace-context.tsx`), reloaded every 10 seconds while something is waiting
(tab visible, at most 10 minutes after the last activity). Under the reply that created a
request or ticket, the customer sees the support team's replies and a status line. The bot
learns what the support team did from the server's own records (`app/lib/support-records.ts`),
not from the browser's history, so it can say a refund was approved. Two sample tickets and two
sample history rows live in the browser only. When the Claude spend limit is hit, the chat shows
"The demo is paused until the 1st" for the rest of the month; owners can test this with
`debug_budget_reached`.
7. Guided walkthrough (three scenarios plus the ineligible refund).
Built: "Try a scenario" in the header (`app/lib/scenarios.ts`). Each button starts a fresh chat on
its demo account (A12, or A14 for the ineligible refund), sends its question, shows the
customer side and the support-team view where the result lands. The Refund question is worded
as a request, so it reaches Approvals in one step. When the rule check fails, a "Talk to a
person" button appears under the reply (decided from the trace, not the wording). Tested in
Chrome: all four scenarios, three runs in a row. In 5 of 5 direct runs the ineligible refund
explained the failed condition without handing off.
8. Traces; live-Haiku answer eval with spot-checks.
9. README update; then the case-study page (O8).
