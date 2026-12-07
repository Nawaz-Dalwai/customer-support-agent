// Refund approval queue and audit log (PRODUCT_SPEC.md sections 4.4-4.5, build step 3).
// The agent can only *request* a refund, and only for a purchase that passes the refund rule.
// A person approves or rejects it through a separate route the model cannot call. Every step is
// written to an append-only audit log. Demo only: approving changes a record, it moves no money.
//
// Everything is scoped to a sandbox (one visitor's browser), so visitors never see each other's
// requests. Storage is behind ApprovalStore: Upstash Redis in production (approvals-redis.ts),
// an in-memory store in local development and tests.
import crypto from "node:crypto";
import type { Account } from "./mock-accounts.ts";
import { latestPlanPurchase } from "./mock-accounts.ts";
import { checkRefundEligibility, daysBetween, type RefundCheck } from "./refund-rule.ts";
import type { QueueTicket } from "./queue.ts";

export const SANDBOX_TTL_DAYS = 7;

export type ApprovalStatus = "pending" | "approved" | "rejected";

export const REJECT_REASONS = [
  "Needs more information",
  "Looks like misuse",
  "Already resolved another way",
  "Other",
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

export interface ApprovalRequest {
  id: string; // e.g. "RF-3A9C1F"
  sandbox_id: string;
  account_id: string;
  account_label: string;
  purchase_id: string;
  plan: string; // e.g. "Premium plan"
  billing: "monthly" | "yearly";
  purchased_at: string;
  days_since_purchase: number;
  rule: { eligible: boolean; checks: RefundCheck[]; reason: string }; // the check at request time
  tools_run: string[];
  reply_id?: string; // the bot reply that made the request (its Insights record gets the decision)
  customer_message: string;
  customer_reason: string; // the agent's one-line summary of why the customer wants a refund
  status: ApprovalStatus;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
  reject_reason: RejectReason | null;
}

export type AuditEventType = "rule_failed" | "requested" | "duplicate" | "approved" | "rejected" | "decision_refused";

export interface AuditEvent {
  at: string;
  type: AuditEventType;
  actor: "agent" | "support_team";
  account_id: string;
  approval_id: string | null;
  detail: string;
}

export interface ApprovalStore {
  listApprovals(sandboxId: string): Promise<ApprovalRequest[]>; // newest first
  saveApproval(approval: ApprovalRequest): Promise<void>; // insert or replace by id
  appendAudit(sandboxId: string, event: AuditEvent): Promise<void>;
  listAudit(sandboxId: string): Promise<AuditEvent[]>; // newest first
  // The visitor's handed-over tickets (the Queue tab)
  listTickets(sandboxId: string): Promise<QueueTicket[]>;
  saveTicket(ticket: QueueTicket): Promise<void>; // insert or replace by id
}

/** In-memory store for local development and tests. Lost on restart. */
export class MemoryApprovalStore implements ApprovalStore {
  private approvals = new Map<string, ApprovalRequest[]>();
  private audit = new Map<string, AuditEvent[]>();
  private tickets = new Map<string, QueueTicket[]>();
  async listApprovals(sandboxId: string) {
    return [...(this.approvals.get(sandboxId) ?? [])];
  }
  async saveApproval(approval: ApprovalRequest) {
    const list = (this.approvals.get(approval.sandbox_id) ?? []).filter((a) => a.id !== approval.id);
    this.approvals.set(approval.sandbox_id, [approval, ...list].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  }
  async appendAudit(sandboxId: string, event: AuditEvent) {
    this.audit.set(sandboxId, [event, ...(this.audit.get(sandboxId) ?? [])]);
  }
  async listAudit(sandboxId: string) {
    return [...(this.audit.get(sandboxId) ?? [])];
  }
  async listTickets(sandboxId: string) {
    return [...(this.tickets.get(sandboxId) ?? [])];
  }
  async saveTicket(ticket: QueueTicket) {
    const list = (this.tickets.get(ticket.sandbox_id) ?? []).filter((t) => t.id !== ticket.id);
    this.tickets.set(ticket.sandbox_id, [ticket, ...list]);
  }
}

const newApprovalId = () => `RF-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

/** Record that the rule turned a refund down, so the history can show "Not created". */
export async function recordRuleFailure(store: ApprovalStore, sandboxId: string, account: Account, reason: string, now: Date) {
  await store.appendAudit(sandboxId, { at: now.toISOString(), type: "rule_failed", actor: "agent", account_id: account.id, approval_id: null, detail: reason });
}

export type CreateResult =
  | { created: true; approval: ApprovalRequest }
  | { created: false; reason: "not_eligible" | "no_plan" | "duplicate" | "quota"; message: string; approval?: ApprovalRequest };

/**
 * The agent's only path to a refund. Runs the refund rule again here, in code, so a request can
 * never be created for a purchase that fails it, whatever the conversation says.
 */
export async function createRefundRequest(args: {
  store: ApprovalStore;
  sandboxId: string;
  account: Account;
  now: Date;
  customerMessage: string;
  customerReason: string;
  toolsRun: string[];
  replyId?: string;
  // Called last, only when a request would really be created: the visitor's daily quota.
  allowCreate?: () => Promise<boolean>;
}): Promise<CreateResult> {
  const { store, sandboxId, account, now } = args;
  const plan = latestPlanPurchase(account);
  if (!plan) {
    await recordRuleFailure(store, sandboxId, account, "Not eligible: no site plan on this account that could be refunded.", now);
    return { created: false, reason: "no_plan", message: "There is no site plan on this account that could be refunded." };
  }
  const decision = checkRefundEligibility(account, plan.id, now)!;
  if (!decision.eligible) {
    await recordRuleFailure(store, sandboxId, account, decision.reason, now);
    return { created: false, reason: "not_eligible", message: decision.reason };
  }
  const existing = (await store.listApprovals(sandboxId)).find((a) => a.purchase_id === plan.id && a.status !== "rejected");
  if (existing) {
    await store.appendAudit(sandboxId, { at: now.toISOString(), type: "duplicate", actor: "agent", account_id: account.id, approval_id: existing.id, detail: `Request already exists (${existing.status})` });
    return { created: false, reason: "duplicate", message: `A refund request for this plan already exists and is ${existing.status}.`, approval: existing };
  }
  if (args.allowCreate && !(await args.allowCreate())) {
    return { created: false, reason: "quota", message: "The daily limit of refund requests for this demo has been reached. A person can still help through the support team." };
  }
  const approval: ApprovalRequest = {
    id: newApprovalId(),
    sandbox_id: sandboxId,
    account_id: account.id,
    account_label: account.label,
    purchase_id: plan.id,
    plan: plan.name,
    billing: plan.billing,
    purchased_at: plan.purchasedAt,
    days_since_purchase: daysBetween(new Date(plan.purchasedAt), now),
    rule: { eligible: true, checks: decision.checks, reason: decision.reason },
    tools_run: [...args.toolsRun],
    ...(args.replyId ? { reply_id: args.replyId } : {}),
    customer_message: args.customerMessage.slice(0, 500),
    customer_reason: args.customerReason.slice(0, 200),
    status: "pending",
    created_at: now.toISOString(),
    decided_at: null,
    decided_by: null,
    reject_reason: null,
  };
  await store.saveApproval(approval);
  await store.appendAudit(sandboxId, { at: now.toISOString(), type: "requested", actor: "agent", account_id: account.id, approval_id: approval.id, detail: `${plan.name}, bought ${approval.days_since_purchase} days ago; rule passed 4 of 4` });
  return { created: true, approval };
}

export type DecideResult =
  | { ok: true; approval: ApprovalRequest }
  | { ok: false; status: 404 | 409 | 422; message: string };

/**
 * A support-team decision. Approving re-checks the rule against today's date (a request can go
 * stale), and a request can be decided only once.
 */
export async function decideRefundRequest(args: {
  store: ApprovalStore;
  sandboxId: string;
  approvalId: string;
  decision: "approve" | "reject";
  rejectReason?: RejectReason;
  account: Account | undefined; // the request's account, looked up by the caller
  now: Date;
}): Promise<DecideResult> {
  const { store, sandboxId, now } = args;
  const approval = (await store.listApprovals(sandboxId)).find((a) => a.id === args.approvalId);
  if (!approval) return { ok: false, status: 404, message: "No such request in this sandbox." };
  if (approval.status !== "pending") return { ok: false, status: 409, message: `This request was already ${approval.status}.` };

  if (args.decision === "approve") {
    const recheck = args.account ? checkRefundEligibility(args.account, approval.purchase_id, now) : null;
    if (!recheck?.eligible) {
      const message = recheck ? `Can't approve: ${recheck.reason.replace(/^Not eligible: /, "")}` : "Can't approve: the account was not found.";
      await store.appendAudit(sandboxId, { at: now.toISOString(), type: "decision_refused", actor: "support_team", account_id: approval.account_id, approval_id: approval.id, detail: message });
      return { ok: false, status: 422, message };
    }
  }
  if (args.decision === "reject" && !args.rejectReason) {
    return { ok: false, status: 422, message: "A reason is needed to reject a request." };
  }

  const decided: ApprovalRequest = {
    ...approval,
    status: args.decision === "approve" ? "approved" : "rejected",
    decided_at: now.toISOString(),
    decided_by: "support team (you, in this demo)",
    reject_reason: args.decision === "reject" ? args.rejectReason! : null,
  };
  await store.saveApproval(decided);
  await store.appendAudit(sandboxId, {
    at: now.toISOString(),
    type: decided.status === "approved" ? "approved" : "rejected",
    actor: "support_team",
    account_id: approval.account_id,
    approval_id: approval.id,
    detail: decided.status === "approved" ? "Refund approved (demo: no real refund issued)" : `Rejected: ${decided.reject_reason}`,
  });
  return { ok: true, approval: decided };
}
