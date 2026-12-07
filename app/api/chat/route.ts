import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import crypto from "crypto";
import { retrieveContext } from "@/app/lib/utils";
import { MODELS } from "@/app/lib/models";
import {
  OWNER_MAX_MESSAGE_CHARS,
  PUBLIC_MAX_MESSAGE_CHARS,
  PUBLIC_MODEL_ID,
  clientIp,
  consumePublicRequest,
  isOwner,
  consumePublicRefundRequest,
} from "@/app/lib/access";
import customerSupportCategories from "@/app/lib/customer_support_categories.json";
import { clip, saveSignal } from "@/app/lib/signals";
import {
  DEFAULT_ESCALATION_LEVEL,
  ESCALATION_LEVEL_IDS,
  type EscalationLevel,
} from "@/app/lib/escalation-levels";
import { systemInstructions } from "@/app/lib/chat-prompt";
import { AGENT_TOOLS, TOOL_NAMES, executeTool, type ToolContext, type ToolOutcome } from "@/app/lib/agent-tools";
import { ACCOUNT_SEEDS } from "@/app/lib/mock-accounts";
import { getApprovalStore } from "@/app/lib/approvals-redis";
import { sandboxFor } from "@/app/lib/sandbox";
import { replyCost } from "@/app/lib/pricing";
import { describeSupportRecords } from "@/app/lib/support-records";
import { after } from "next/server";
import type { ReplyRefund, TraceStep } from "@/app/lib/reply-trace";

// Opus replies can take ~10-20s; give the serverless function room beyond short platform defaults
export const maxDuration = 60;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const CATEGORY_IDS = customerSupportCategories.categories.map((c) => c.id) as [string, ...string[]];
const MAX_MESSAGES = 40;

// Agent loop limits (PRODUCT_SPEC.md section 4.3): at most 4 Claude calls per customer message
// (3 rounds of tool calls plus the final answer), and the whole reply within 25 seconds.
const MAX_CLAUDE_CALLS = 4;
const REPLY_TIME_LIMIT_S = 25;
const CLAUDE_CALL_TIMEOUT_MS = 20_000;
// Mock accounts a visitor may play (build step 6 replaces this with a per-visitor sandbox).
// Visitors play one of the two demo accounts; the owner may also pick any seed account (for evals)
const DEMO_ACCOUNTS = ["A12", "A14"] as const;
const SEED_ACCOUNT_IDS = ACCOUNT_SEEDS.map((a) => a.id);

// ---- Request validation (everything from the browser is untrusted) ----------------------
const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(20000),
      }),
    )
    .min(1)
    .max(MAX_MESSAGES),
  model: z.string(),
  escalation_level: z.enum(ESCALATION_LEVEL_IDS).default(DEFAULT_ESCALATION_LEVEL),
  // Set when this message was sent by "Try again" under a reply the customer said didn't fix it
  retry_of: z.uuid().optional(),
  // Which mock account the visitor is playing; the tools read only this account
  demo_account: z.string().max(8).default("A12"),
  // Owner-only test hook: make this tool fail, to check the retry-then-hand-off path
  debug_fail_tool: z.enum(TOOL_NAMES as [string, ...string[]]).optional(),
  // Owner-only test hook: answer as if the monthly Claude budget were used up (no Claude call)
  debug_budget_reached: z.boolean().optional(),
});

// ---- Structured output: Claude's reply must match this schema ----------------------------
// (Replaces the original "prefill `{` and hope" approach - prefill returns a 400 on current models.)
const responseSchema = z.object({
  thinking: z.string().describe("One or two sentences on how you answered, written after any tool calls are done"),
  response: z.string().describe("Your final reply to the user, in Markdown. Never empty"),
  user_mood: z.enum(["positive", "neutral", "negative", "curious", "frustrated", "confused"]),
  suggested_questions: z
    .array(z.string())
    .describe(
      "Up to 3 short follow-up questions the user might ask next that the provided help articles answer; fewer or none if the articles don't support them; empty when redirecting",
    ),
  debug: z.object({
    context_used: z.boolean().describe("True if the retrieved help articles were used in the answer"),
  }),
  matched_categories: z.array(z.enum(CATEGORY_IDS)),
  redirect_to_agent: z.object({
    should_redirect: z.boolean(),
    reason: z.string().describe("Why a human agent is needed; empty string when should_redirect is false"),
  }),
});
type SupportResponse = z.infer<typeof responseSchema>;

// Earlier assistant turns are stored by the client as the whole JSON reply; send Claude only the text.
const toHistoryText = (role: string, content: string) => {
  if (role !== "assistant") return content;
  try {
    const parsed = JSON.parse(content);
    return typeof parsed?.response === "string" && parsed.response ? parsed.response : content;
  } catch {
    return content;
  }
};

// An assistant turn that called tools goes back to Claude unchanged, except that the SDK's parsed
// copy of any text block is dropped (it is not part of the API's message format).
const toBlockParam = (block: Anthropic.Beta.BetaContentBlock): Anthropic.Beta.BetaContentBlockParam =>
  block.type === "text" ? { type: "text", text: block.text } : (block as Anthropic.Beta.BetaContentBlockParam);

const PUBLIC_DAILY_LABEL = "10 questions per 24 hours";
// 10 exchanges of a 500-char question plus a typical reply fit comfortably under this
const PUBLIC_MAX_HISTORY_CHARS = 40000;

const hoursUntil = (resetMs: number) => {
  const hours = Math.max(1, Math.ceil((resetMs - Date.now()) / 3_600_000));
  return hours === 1 ? "about an hour" : `about ${hours} hours`;
};

// Shown when the Claude API spend limit (or account credit) is used up
const USAGE_LIMIT_MESSAGE =
  "This demo has reached its monthly AI usage limit, so I can't answer right now. Please check back later.";

// The API reports billing problems as a 402 `billing_error`. A Console spend limit or empty
// credit balance has also been reported as a 400 with an explanatory message, so check both.
// (No typed SDK class covers these, so the 400 case falls back to the message text.)
function isUsageLimitError(error: unknown): boolean {
  if (!(error instanceof Anthropic.APIError)) return false;
  if (error.status === 402 || error.type === "billing_error") return true;
  return (
    error.status === 400 &&
    /usage limit|spend limit|credit balance is too low/i.test(error.message)
  );
}

const debugHeader =(data: Record<string, unknown>) =>
  JSON.stringify({ msg: "chat route", data, timestamp: new Date().toISOString() })
    .replace(/[^\x20-\x7E]/g, "")
    .slice(0, 1000);

const jsonResponse = (body: unknown, status = 200, debug?: Record<string, unknown>, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...(debug ? { "X-Debug-Data": debugHeader(debug) } : {}),
      ...extraHeaders,
    },
  });

const fallbackReply = (response: string, reason: string, redirect = false): SupportResponse & { id: string } => ({
  id: crypto.randomUUID(),
  thinking: reason,
  response,
  user_mood: "neutral",
  suggested_questions: [],
  debug: { context_used: false },
  matched_categories: [],
  redirect_to_agent: { should_redirect: redirect, reason: redirect ? reason : "" },
});

export async function POST(req: Request) {
  const started = performance.now();
  const elapsed = () => Number(((performance.now() - started) / 1000).toFixed(2));

  // Each browser gets its own sandbox for refund requests; every response (re)sets the cookie if new
  const sandbox = sandboxFor(req);
  const send = (body: unknown, status = 200, debug?: Record<string, unknown>) =>
    jsonResponse(body, status, debug, sandbox.setCookie ? { "Set-Cookie": sandbox.setCookie } : {});

  // 1. Validate input
  const parsedRequest = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsedRequest.success) {
    return send({ error: "Invalid request" }, 400);
  }
  const {
    messages,
    escalation_level: escalationLevel,
    retry_of: retryOf,
    demo_account: demoAccount,
    debug_fail_tool: debugFailTool,
    debug_budget_reached: debugBudgetReached,
  } = parsedRequest.data;

  // Owner (signed-in browser): any allowed model, no limits. Public visitors: Haiku only,
  // short messages, and a per-IP request quota - all enforced here, not just in the UI.
  const owner = isOwner(req);
  if (owner && debugBudgetReached) {
    return send({ ...fallbackReply(USAGE_LIMIT_MESSAGE, "Simulated usage limit"), budget_reached: true }, 503);
  }
  const accountAllowed = owner ? SEED_ACCOUNT_IDS.includes(demoAccount) : (DEMO_ACCOUNTS as readonly string[]).includes(demoAccount);
  if (!accountAllowed) {
    return send({ error: "Unknown demo account" }, 400);
  }
  const model = owner ? parsedRequest.data.model : PUBLIC_MODEL_ID;
  const modelConfig = MODELS.find((m) => m.id === model);
  if (!modelConfig) {
    return send({ error: "Unsupported model" }, 400);
  }
  const latest = messages[messages.length - 1];
  if (latest.role !== "user" || !latest.content.trim()) {
    return send({ error: "Invalid message" }, 400);
  }
  const maxChars = owner ? OWNER_MAX_MESSAGE_CHARS : PUBLIC_MAX_MESSAGE_CHARS;
  if (latest.content.length > maxChars) {
    return send(
      fallbackReply(
        `Please keep your message under ${maxChars} characters (this one has ${latest.content.length}).`,
        "Message too long",
      ),
      400,
    );
  }

  // Visitors could otherwise send a long fabricated history to inflate each request's cost
  const historyChars = messages.reduce((n, m) => n + m.content.length, 0);
  if (!owner && historyChars > PUBLIC_MAX_HISTORY_CHARS) {
    return send(
      fallbackReply("This conversation is getting long. Please refresh the page to start a new one.", "History too long"),
      400,
    );
  }

  let remaining: number | null = null;
  if (!owner) {
    const limit = await consumePublicRequest(clientIp(req));
    if (!limit.allowed) {
      if (limit.denyReason === "store_unavailable") {
        return send(
          fallbackReply(
            "The demo is temporarily unavailable. Please try again later.",
            "Rate limit store unavailable",
          ),
          503,
        );
      }
      const message =
        limit.reset != null
          ? `You've used all ${PUBLIC_DAILY_LABEL} for this demo. Please come back in ${hoursUntil(limit.reset)}.`
          : "You've used today's demo questions. Please come back tomorrow.";
      return send(
        { ...fallbackReply(message, "Visitor rate limit"), limits: { remaining: 0 } },
        429,
      );
    }
    remaining = limit.remaining;
  }

  // 2. Retrieve help articles (knowledge base ID comes from the server env). For a follow-up,
  //    the user's previous message is searched alongside it so "what if that fails?" keeps its topic.
  const previousUser = messages.slice(0, -1).findLast((m) => m.role === "user")?.content;
  const rag = await retrieveContext({ latest: latest.content, previous: previousUser }, process.env.KNOWLEDGE_BASE_ID);
  const ragSeconds = elapsed();

  const articlesBlock = rag.isRagWorking && rag.context
    ? `Help articles retrieved for the user's latest message:\n<documents>\n${rag.context}\n</documents>`
    : "No help articles were found for the user's latest message.";

  // 3. Ask Claude for a structured reply. Claude may first call read-only tools on the visitor's
  //    own mock account; each round's results go back to it until it answers. On the last allowed
  //    call tools are switched off, so the loop always ends with a structured reply or a hand-off.
  // What the support team has done for this visitor (refund decisions, ticket replies), from the
  // store, so the bot can answer "was my refund approved?" without trusting the browser's history
  const approvalStore = getApprovalStore();
  let supportRecords: string | null = null;
  try {
    const [sbxApprovals, sbxTickets] = await Promise.all([approvalStore.listApprovals(sandbox.id), approvalStore.listTickets(sandbox.id)]);
    supportRecords = describeSupportRecords(sbxApprovals, sbxTickets, demoAccount);
  } catch (error) {
    console.error("Support records not loaded:", error);
  }
  const visitorIp = clientIp(req);
  // Known before Claude runs, so a refund request can point back at this reply's record
  const replyId = crypto.randomUUID();
  const toolCtx: ToolContext = {
    accountId: demoAccount,
    now: new Date(),
    ...(owner && debugFailTool ? { failTool: debugFailTool } : {}),
    sandboxId: sandbox.id,
    store: approvalStore,
    customerMessage: latest.content,
    replyId,
    // Visitors: 3 refund requests a day. Owner: unlimited.
    allowRefundRequest: owner ? undefined : async () => (await consumePublicRefundRequest(visitorIp)).allowed,
    state: { toolsRun: [], eligibleChecked: false, approval: null },
  };
  const conversation: Anthropic.Beta.BetaMessageParam[] = messages.map((m) => ({
    role: m.role,
    content: toHistoryText(m.role, m.content),
  }));
  const toolCalls: ToolOutcome[] = [];
  const usage = { input_tokens: 0, output_tokens: 0 };
  // Every step in order, for "How this answer was made" and the reply record
  const traceSteps: TraceStep[] = [
    {
      kind: "search",
      step: "search_help",
      ok: rag.isRagWorking,
      detail: `${rag.ragSources.length} article chunks found`,
      ms: Math.round(ragSeconds * 1000),
    },
  ];
  let claudeCalls = 0;
  let stoppedBy: "tool_failure" | "time_limit" | null = null;
  let emptyReplyRetried = false;

  try {
    let response;
    while (true) {
      claudeCalls++;
      const lastCall = claudeCalls >= MAX_CLAUDE_CALLS;
      const callStarted = performance.now();
      response = await client.beta.messages.parse(
        {
          model: modelConfig.id,
          max_tokens: 16000,
          system: [
            { type: "text", text: systemInstructions(escalationLevel) },
            { type: "text", text: articlesBlock },
            ...(supportRecords ? [{ type: "text" as const, text: supportRecords }] : []),
          ],
          messages: conversation,
          tools: AGENT_TOOLS,
          tool_choice: { type: lastCall ? "none" : "auto" },
          output_config: {
            format: betaZodOutputFormat(responseSchema),
            effort: "low", // chat: low effort keeps replies fast; raise if answers need more reasoning
          },
          ...(modelConfig.serverFallback
            ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
            : {}),
        },
        { timeout: CLAUDE_CALL_TIMEOUT_MS },
      );
      usage.input_tokens += response.usage.input_tokens;
      usage.output_tokens += response.usage.output_tokens;
      const callCost = replyCost({ model: response.model, input_tokens: response.usage.input_tokens, output_tokens: response.usage.output_tokens, turn: 1 }).claude_usd;
      traceSteps.push({
        kind: "model",
        step: "claude_call",
        call: claudeCalls,
        ok: response.stop_reason !== "refusal",
        detail: `${response.usage.input_tokens.toLocaleString("en-US")} in, ${response.usage.output_tokens.toLocaleString("en-US")} out tokens${response.stop_reason === "tool_use" ? ", asked for tools" : ""}`,
        ms: Math.round(performance.now() - callStarted),
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
        cost_usd: callCost == null ? null : Number(callCost.toFixed(6)),
        stop_reason: response.stop_reason,
      });

      // Haiku sometimes plans a tool call inside its JSON instead of making it, leaving the reply
      // empty. Ask once more (within the call limit) rather than send the customer a blank reply.
      if (response.stop_reason === "end_turn" && response.parsed_output && !response.parsed_output.response.trim()) {
        if (!lastCall && !emptyReplyRetried && elapsed() <= REPLY_TIME_LIMIT_S) {
          emptyReplyRetried = true;
          conversation.push({
            role: "system",
            content:
              "Your last reply was empty. If you need one of your tools to answer, call it now. Otherwise write your answer to the customer in the response field.",
          } as unknown as Anthropic.Beta.BetaMessageParam);
          continue;
        }
      }
      if (response.stop_reason !== "tool_use") break;

      // Run this round's tool calls (in parallel) and return all results in one user message
      const uses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      conversation.push({ role: "assistant", content: response.content.map(toBlockParam) });
      const outcomes = await Promise.all(uses.map((u) => executeTool(u.name, u.input, toolCtx)));
      toolCalls.push(...outcomes);
      traceSteps.push(
        ...outcomes.map((o) => ({
          kind: "tool" as const,
          step: o.name,
          ok: o.ok,
          detail: o.summary,
          ms: o.ms,
          input: o.input,
          attempts: o.attempts,
          invalid_input: o.invalidInput,
        })),
      );
      conversation.push({
        role: "user",
        content: outcomes.map((o, i) => ({
          type: "tool_result" as const,
          tool_use_id: uses[i].id,
          content: o.content,
          ...(o.ok ? {} : { is_error: true }),
        })),
      });
      // A tool that failed even after its retry: hand off rather than guess
      if (outcomes.some((o) => !o.ok && !o.invalidInput)) {
        stoppedBy = "tool_failure";
        break;
      }
      if (elapsed() > REPLY_TIME_LIMIT_S) {
        stoppedBy = "time_limit";
        break;
      }
    }

    const trace = traceSteps;
    // Refund rule result and the request this reply made (the decision is added later by /api/approvals)
    const ruleChecks = toolCalls.filter((o) => o.name === "check_refund_eligibility" && o.ok);
    const madeRequest = toolCtx.state!.approval?.reply_id === replyId ? toolCtx.state!.approval : null;
    const refund: ReplyRefund | undefined =
      ruleChecks.length || toolCalls.some((o) => o.name === "request_refund_approval")
        ? {
            rule_checked: ruleChecks.length > 0,
            rule_passed: ruleChecks.length ? toolCtx.state!.eligibleChecked : null,
            request_id: madeRequest?.id ?? null,
            decision: null,
            reject_reason: null,
            decided_at: null,
          }
        : undefined;
    const debug = {
      model: response.model,
      stop_reason: response.stop_reason,
      rag_working: rag.isRagWorking,
      rag_seconds: ragSeconds,
      total_seconds: elapsed(),
      input_tokens: usage.input_tokens,
      output_tokens: usage.output_tokens,
      claude_calls: claudeCalls,
      tools: toolCalls.map((o) => `${o.name}:${o.ok ? "ok" : "failed"}`).join(","),
      ...(stoppedBy ? { stopped_by: stoppedBy } : {}),
    };
    console.log("💬 chat", debug);
    // For "How this answer was made" under the reply
    const cost = replyCost({ model: response.model, input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, turn: messages.filter((m) => m.role === "user").length });
    const meta = { model: response.model, seconds: debug.total_seconds, cost_usd: cost.total_usd == null ? null : Number(cost.total_usd.toFixed(5)) };

    // Logged after the response is sent, so a slow or missing store never delays the reply
    const logReply = (reply: SupportResponse & { id: string }, refused: boolean) =>
      after(() =>
        saveSignal({
          id: reply.id,
          created_at: new Date().toISOString(),
          requested_by: owner ? "owner" : "visitor",
          model: response.model,
          escalation_level: escalationLevel,
          ...(retryOf ? { retry_of: retryOf } : {}),
          turn: messages.filter((m) => m.role === "user").length,
          question: clip(latest.content, 1000),
          response: clip(reply.response, 4000),
          user_mood: reply.user_mood,
          matched_categories: reply.matched_categories,
          handed_off: reply.redirect_to_agent.should_redirect,
          handoff_reason: reply.redirect_to_agent.reason,
          context_used: reply.debug.context_used,
          refused,
          rag_working: rag.isRagWorking,
          sources: rag.ragSources.map((s) => ({ file: s.fileName, score: Number(s.score.toFixed(3)) })),
          search_seconds: ragSeconds,
          total_seconds: debug.total_seconds,
          input_tokens: debug.input_tokens,
          output_tokens: debug.output_tokens,
          claude_calls: claudeCalls,
          tool_calls: toolCalls.map((o) => ({ name: o.name, ok: o.ok, attempts: o.attempts, ms: o.ms, invalid_input: o.invalidInput, input: o.input, summary: o.summary })),
          trace,
          ...(refund ? { refund } : {}),
          ...(stoppedBy ? { stopped_by: stoppedBy } : {}),
        }).catch((error) => console.error("Reply signal not saved:", error)),
      );

    if (stoppedBy) {
      const reply = { ...fallbackReply(
        stoppedBy === "tool_failure"
          ? "I couldn't reach your account details just now, so I've passed this to the support team rather than guess."
          : "This is taking longer than it should, so I've passed it to the support team.",
        stoppedBy === "tool_failure" ? "A tool failed after one retry" : `Reply took over ${REPLY_TIME_LIMIT_S}s`,
        true,
      ), id: replyId };
      logReply(reply, false);
      return send({ ...reply, trace, meta, claude_calls: claudeCalls, rag_sources: rag.ragSources, limits: { remaining } }, 200, debug);
    }

    if (response.stop_reason === "refusal") {
      const reply = { ...fallbackReply(
        "I'm not able to help with that here, so I've passed this conversation to our support team.",
        `Declined by safety checks (${response.stop_details?.category ?? "unspecified"})`,
        true,
      ), id: replyId };
      logReply(reply, true);
      return send({ ...reply, trace, claude_calls: claudeCalls }, 200, debug);
    }
    if (!response.parsed_output || !response.parsed_output.response.trim()) {
      console.error("No usable reply; stop_reason:", response.stop_reason);
      return send(
        fallbackReply("Sorry, I couldn't put together a reply. Please try again.", "Reply did not match the schema"),
        502,
        debug,
      );
    }

    if (response.parsed_output.redirect_to_agent.should_redirect) {
      console.log("🚨 Agent redirect:", response.parsed_output.redirect_to_agent.reason);
    }

    const reply = { id: replyId, ...response.parsed_output };
    // A refund request goes to Approvals, not to a support ticket: never both for the same reply
    const approval = toolCtx.state!.approval;
    if (approval && reply.redirect_to_agent.should_redirect) {
      reply.redirect_to_agent = { should_redirect: false, reason: "" };
    }
    logReply(reply, false);

    return send(
      {
        ...reply,
        ...(approval ? { approval: { id: approval.id, status: approval.status, plan: approval.plan } } : {}),
        trace,
        meta,
        claude_calls: claudeCalls,
        rag_sources: rag.ragSources,
        limits: { remaining },
      },
      200,
      debug,
    );
  } catch (error) {
    let status = 500;
    let message = "Sorry, there was an issue processing your request. Please try again later.";
    if (isUsageLimitError(error)) {
      status = 503;
      message = USAGE_LIMIT_MESSAGE;
      console.error("Claude API usage/spend limit reached:", (error as Error).message);
    } else if (error instanceof Anthropic.AuthenticationError) {
      console.error("Anthropic API key rejected");
    } else if (error instanceof Anthropic.RateLimitError) {
      status = 429;
      message = "We're getting a lot of questions right now. Please try again in a moment.";
    } else if (error instanceof Anthropic.BadRequestError) {
      console.error("Bad request to Claude:", error.message);
    } else if (error instanceof Anthropic.APIError) {
      console.error(`Claude API error ${error.status}:`, error.message);
    } else {
      console.error("Chat route error:", error);
    }
    // budget_reached tells the page to pause the chat until the 1st (PRODUCT_SPEC.md section 3.2)
    return send({ ...fallbackReply(message, "Error during message generation"), ...(status === 503 ? { budget_reached: true } : {}) }, status);
  }
}
