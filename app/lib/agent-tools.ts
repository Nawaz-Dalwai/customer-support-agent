// Tools the chat agent may use on its own (PRODUCT_SPEC.md section 4).
// Every tool works on the visitor's own mock account, which the server passes in from the
// session: no tool takes an account id from the model. Three tools are read-only. The fourth,
// request_refund_approval, only adds a request to the Approvals queue for a person to decide;
// it re-runs the refund rule in code first. Nothing here charges or refunds.
// Tool outputs are data for the model, never instructions.
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod/v4";
import { getAccount, latestPlanPurchase, type Account } from "./mock-accounts.ts";
import { checkRefundEligibility, daysBetween } from "./refund-rule.ts";
import { createRefundRequest, recordRuleFailure, type ApprovalRequest, type ApprovalStore } from "./approvals.ts";

export const TOOL_TIMEOUT_MS = 5000;
export const TOOL_ATTEMPTS = 2; // one try plus one retry, then the agent hands off

const noInput = { type: "object" as const, properties: {}, required: [], additionalProperties: false };

export const AGENT_TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "lookup_account",
    description:
      "Look up the customer's own account: their site plans (name, monthly or yearly billing, purchase or last renewal date, next renewal date, whether refunded) and their domains. Use it for questions about the customer's plan, billing dates, renewals or what they own. Read-only. Takes no input: the account always comes from the customer's session.",
    input_schema: noInput,
    strict: true,
  },
  {
    name: "check_domain_status",
    description:
      "Check whether one of the customer's own domains is connected to their site, still waiting for DNS changes, or expired. Use it when the customer asks whether their domain is working, connected or why it doesn't show their site. Only domains on the customer's account can be checked. Read-only.",
    input_schema: {
      type: "object",
      properties: { domain: { type: "string", description: "The domain name, e.g. mybakery.com" } },
      required: ["domain"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "check_refund_eligibility",
    description:
      "Check the customer's latest site plan against the refund rule. Returns each condition and whether it passed. Use it whenever the customer asks for a refund or asks whether they can get one. This only checks: it does not issue or promise a refund, and an eligible refund still needs a person on the support team to approve it. Read-only. Takes no input.",
    input_schema: noInput,
    strict: true,
  },
  {
    name: "request_refund_approval",
    description:
      "Send the customer's request to give back their site plan to the support team's Approvals queue, where a person approves or rejects it. Call it only after check_refund_eligibility returned eligible in this conversation turn, and when the customer has asked for the refund (no need to ask them to confirm a request they already made). Never use it for a disputed, duplicate, unexpected or wrong charge: those go to a person. It does not refund anything: it creates a request. The rule is checked again before the request is created; if the request is not created, the result says why.",
    input_schema: {
      type: "object",
      properties: {
        customer_reason: { type: "string", description: "One short line on why the customer wants the refund, in your words, e.g. 'Site no longer needed'." },
      },
      required: ["customer_reason"],
      additionalProperties: false,
    },
    strict: true,
  },
];

const INPUT_SCHEMAS: Record<string, z.ZodType> = {
  lookup_account: z.object({}).strict(),
  check_domain_status: z.object({ domain: z.string().min(1).max(253) }).strict(),
  check_refund_eligibility: z.object({}).strict(),
  request_refund_approval: z.object({ customer_reason: z.string().min(1).max(300) }).strict(),
};

export const TOOL_NAMES = AGENT_TOOLS.map((t) => t.name);

export interface ToolContext {
  accountId: string; // from the session, never from the model
  now: Date;
  // Test and demo hook: make this tool fail, to exercise the retry-then-hand-off path
  failTool?: string;
  // For request_refund_approval and the audit log. Without a store, that tool fails.
  sandboxId?: string;
  store?: ApprovalStore;
  customerMessage?: string;
  replyId?: string; // stored on a refund request, so its decision can be added to the reply record
  allowRefundRequest?: () => Promise<boolean>; // the visitor's daily quota; absent = unlimited
  // Filled in as the reply runs: which tools ran, whether eligibility passed, what was created
  state?: { toolsRun: string[]; eligibleChecked: boolean; approval: ApprovalRequest | null };
}

export interface ToolOutcome {
  name: string;
  input: unknown;
  ok: boolean;
  invalidInput: boolean; // the model sent arguments that don't match the schema
  attempts: number;
  ms: number;
  content: string; // JSON text for the tool_result block
  summary: string; // one short line for the trace, e.g. "Premium, bought 6 days ago"
}

const isoDate = (iso: string) => iso.slice(0, 10);

function describeAccount(account: Account, now: Date) {
  return {
    note: "Demo account with made-up data.",
    account: account.label,
    plans: account.purchases
      .filter((p) => p.product === "premium_site_plan")
      .map((p) => ({
        name: p.name,
        billing: p.billing,
        purchased_or_renewed_on: isoDate(p.purchasedAt),
        days_ago: daysBetween(new Date(p.purchasedAt), now),
        renews_on: isoDate(p.renewsOn),
        refunded: p.refundedAt !== null,
      })),
    other_purchases: account.purchases
      .filter((p) => p.product !== "premium_site_plan")
      .map((p) => ({ type: p.product, name: p.name, purchased_on: isoDate(p.purchasedAt), refunded: p.refundedAt !== null })),
    domains: account.domains.map((d) => ({ name: d.name, status: d.status })),
  };
}

const DOMAIN_MEANING = {
  connected: "Connected: the domain shows the customer's site.",
  pending_dns:
    "Waiting for DNS: the DNS records at the domain provider don't point to the site yet. Changes can take up to 48 hours to take effect.",
  expired: "Expired: the domain registration has lapsed and must be renewed before it can show the site.",
} as const;

// The tool bodies, working on the session's account. Each returns [result, summary].
async function runTool(name: string, input: Record<string, unknown>, ctx: ToolContext): Promise<[unknown, string]> {
  const account = getAccount(ctx.accountId, ctx.now);
  if (!account) throw new Error("Account not found");

  if (name === "lookup_account") {
    const plan = latestPlanPurchase(account);
    const summary = plan
      ? `${plan.name}, ${plan.billing}, bought ${daysBetween(new Date(plan.purchasedAt), ctx.now)} days ago`
      : "no active site plan";
    return [describeAccount(account, ctx.now), summary];
  }

  if (name === "check_domain_status") {
    const asked = String(input.domain).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    const domain = account.domains.find((d) => d.name === asked);
    if (!domain) {
      return [
        { found: false, domain: asked, message: "This domain is not on the customer's account, so its status can't be checked here.", domains_on_account: account.domains.map((d) => d.name) },
        `${asked}: not on this account`,
      ];
    }
    return [
      { found: true, domain: domain.name, status: domain.status, since: isoDate(domain.since), meaning: DOMAIN_MEANING[domain.status] },
      `${domain.name}: ${domain.status.replace("_", " ")}`,
    ];
  }

  if (name === "check_refund_eligibility") {
    const plan = latestPlanPurchase(account);
    if (!plan) {
      if (ctx.store && ctx.sandboxId) await recordRuleFailure(ctx.store, ctx.sandboxId, account, "Not eligible: no site plan on this account that could be refunded.", ctx.now);
      return [{ eligible: false, reason: "No site plan on this account that could be refunded." }, "no plan to refund"];
    }
    const decision = checkRefundEligibility(account, plan.id, ctx.now)!;
    const passed = decision.checks.filter((c) => c.passed).length;
    if (ctx.state && decision.eligible) ctx.state.eligibleChecked = true;
    if (!decision.eligible && ctx.store && ctx.sandboxId) await recordRuleFailure(ctx.store, ctx.sandboxId, account, decision.reason, ctx.now);
    return [
      {
        eligible: decision.eligible,
        plan: plan.name,
        checks: decision.checks.map((c) => ({ condition: c.label, passed: c.passed, found: c.value })),
        reason: decision.reason,
        note: "Demo rule, not the platform's real refund policy. Checking issues nothing: an eligible refund still needs a person to approve it.",
      },
      decision.eligible ? `passed ${passed} of ${decision.checks.length}` : `failed: ${decision.checks.find((c) => !c.passed)!.label.toLowerCase()}`,
    ];
  }

  if (name === "request_refund_approval") {
    if (!ctx.store || !ctx.sandboxId) throw new Error("Approvals are not available");
    // A logical refusal is a normal result (ok), not a tool failure, so it doesn't trigger a hand-off.
    if (!ctx.state?.eligibleChecked) {
      return [{ created: false, reason: "Run check_refund_eligibility first; a request can only follow an eligible check." }, "not created: eligibility not checked"];
    }
    const result = await createRefundRequest({
      store: ctx.store,
      sandboxId: ctx.sandboxId,
      account,
      now: ctx.now,
      customerMessage: ctx.customerMessage ?? "",
      customerReason: String(input.customer_reason),
      toolsRun: ctx.state.toolsRun,
      replyId: ctx.replyId,
      allowCreate: ctx.allowRefundRequest,
    });
    if (result.created) {
      ctx.state.approval = result.approval;
      return [
        { created: true, request_id: result.approval.id, status: "pending", note: "A person on the support team will approve or reject it. Nothing is refunded until then, and in this demo no money moves at all." },
        `request ${result.approval.id} sent to Approvals`,
      ];
    }
    if (result.reason === "duplicate" && result.approval) ctx.state.approval = result.approval;
    return [{ created: false, reason: result.message, request_id: result.approval?.id ?? null }, `not created: ${result.reason.replace("_", " ")}`];
  }

  throw new Error(`Unknown tool: ${name}`);
}

function withTimeout<T>(work: () => T | Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms / 1000}s`)), ms);
    Promise.resolve()
      .then(work)
      .then(
        (v) => { clearTimeout(timer); resolve(v); },
        (e) => { clearTimeout(timer); reject(e); },
      );
  });
}

/** Validate the model's arguments, run the tool with a timeout, retry once on failure. */
export async function executeTool(name: string, input: unknown, ctx: ToolContext, timeoutMs = TOOL_TIMEOUT_MS): Promise<ToolOutcome> {
  const started = Date.now();
  const schema = INPUT_SCHEMAS[name];
  if (!schema) {
    return { name, input, ok: false, invalidInput: true, attempts: 0, ms: 0, content: JSON.stringify({ error: `Unknown tool ${name}` }), summary: "unknown tool" };
  }
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    return { name, input, ok: false, invalidInput: true, attempts: 0, ms: 0, content: JSON.stringify({ error: "Invalid arguments for this tool." }), summary: "invalid arguments" };
  }

  let lastError = "";
  for (let attempt = 1; attempt <= TOOL_ATTEMPTS; attempt++) {
    try {
      const [result, summary] = await withTimeout(() => {
        if (ctx.failTool === name) throw new Error("simulated failure");
        return runTool(name, parsed.data as Record<string, unknown>, ctx);
      }, timeoutMs);
      ctx.state?.toolsRun.push(name);
      return { name, input: parsed.data, ok: true, invalidInput: false, attempts: attempt, ms: Date.now() - started, content: JSON.stringify(result), summary };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  return {
    name,
    input: parsed.data,
    ok: false,
    invalidInput: false,
    attempts: TOOL_ATTEMPTS,
    ms: Date.now() - started,
    content: JSON.stringify({ error: `The tool failed: ${lastError}` }),
    summary: `failed twice: ${lastError}`,
  };
}
