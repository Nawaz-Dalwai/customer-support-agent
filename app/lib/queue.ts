// The support team's ticket queue (PRODUCT_SPEC.md section 3.3). A handed-over conversation
// becomes a ticket in the visitor's own sandbox; the visitor, playing the support team, can reply,
// resolve, or mark the hand-off as not needed. Pure functions: storage is in approvals-redis.ts.
import type { HandoffTicket } from "./handoff.ts";

export const MAX_REPLIES_PER_TICKET = 10;
export const MAX_REPLY_CHARS = 1000;

export interface TeamReply {
  at: string;
  text: string;
}

export interface QueueTicket extends Omit<HandoffTicket, "status"> {
  sandbox_id: string;
  reply_id: string | null; // the bot reply that handed off, for "This hand-off wasn't needed"
  status: "open" | "resolved";
  replies: TeamReply[];
  unneeded: boolean;
  updated_at: string;
}

export function toQueueTicket(ticket: HandoffTicket, sandboxId: string, replyId: string | null): QueueTicket {
  const { status: _queued, ...rest } = ticket;
  return { ...rest, sandbox_id: sandboxId, reply_id: replyId, status: "open", replies: [], unneeded: false, updated_at: ticket.created_at };
}

export type TicketAction =
  | { action: "reply"; text: string; resolve?: boolean }
  | { action: "resolve" }
  | { action: "unneeded" };

export type TicketActionResult = { ok: true; ticket: QueueTicket } | { ok: false; status: 409 | 422; message: string };

/** Apply a support-team action. Resolved tickets are closed: no more replies or changes. */
export function applyTicketAction(ticket: QueueTicket, act: TicketAction, now: Date): TicketActionResult {
  if (ticket.status === "resolved") return { ok: false, status: 409, message: "This ticket is already resolved." };
  const at = now.toISOString();

  if (act.action === "reply") {
    const text = act.text.trim();
    if (!text) return { ok: false, status: 422, message: "Write a reply first." };
    if (text.length > MAX_REPLY_CHARS) return { ok: false, status: 422, message: `Replies can be up to ${MAX_REPLY_CHARS} characters.` };
    if (ticket.replies.length >= MAX_REPLIES_PER_TICKET) return { ok: false, status: 422, message: "This ticket has reached the demo's reply limit." };
    return {
      ok: true,
      ticket: { ...ticket, replies: [...ticket.replies, { at, text }], status: act.resolve ? "resolved" : "open", updated_at: at },
    };
  }
  if (act.action === "resolve") return { ok: true, ticket: { ...ticket, status: "resolved", updated_at: at } };
  if (ticket.unneeded) return { ok: false, status: 409, message: "Already marked as not needed." };
  return { ok: true, ticket: { ...ticket, unneeded: true, updated_at: at } };
}

const PRIORITY_ORDER = { urgent: 0, high: 1, normal: 2 } as const;

/** Most urgent first: open before resolved, then priority, then oldest first (waiting longest). */
export function sortQueue(tickets: QueueTicket[]): QueueTicket[] {
  return [...tickets].sort(
    (a, b) =>
      Number(a.status === "resolved") - Number(b.status === "resolved") ||
      PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
      a.created_at.localeCompare(b.created_at),
  );
}
