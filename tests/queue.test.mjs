// Unit tests for the support team's ticket queue (app/lib/queue.ts). Run with: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_REPLIES_PER_TICKET, applyTicketAction, sortQueue, toQueueTicket } from "../app/lib/queue.ts";
import { MemoryApprovalStore } from "../app/lib/approvals.ts";

const NOW = new Date("2026-12-07T12:00:00Z");
const handoff = (over = {}) => ({
  id: "T-1",
  created_at: "2026-12-07T11:00:00Z",
  status: "queued",
  queue: "Billing",
  priority: "normal",
  priority_reason: "No urgency signs",
  escalation_reason: "Asked for a person",
  user_mood: "neutral",
  categories: [],
  summary: "Wants a refund outside the window",
  transcript: [],
  requested_by: "visitor",
  ...over,
});
const ticket = (over = {}) => toQueueTicket(handoff(over), "sbx-1", null);

test("a new ticket is open, with no replies", () => {
  const t = ticket();
  assert.equal(t.status, "open");
  assert.deepEqual(t.replies, []);
  assert.equal(t.unneeded, false);
  assert.equal(t.sandbox_id, "sbx-1");
});

test("reply adds the text; send and resolve also closes it", () => {
  const r1 = applyTicketAction(ticket(), { action: "reply", text: "  Hi there  " }, NOW);
  assert.equal(r1.ok, true);
  assert.equal(r1.ticket.replies[0].text, "Hi there");
  assert.equal(r1.ticket.status, "open");
  const r2 = applyTicketAction(r1.ticket, { action: "reply", text: "Done", resolve: true }, NOW);
  assert.equal(r2.ticket.status, "resolved");
  assert.equal(r2.ticket.replies.length, 2);
});

test("an empty or too long reply is refused", () => {
  assert.equal(applyTicketAction(ticket(), { action: "reply", text: "   " }, NOW).status, 422);
  assert.equal(applyTicketAction(ticket(), { action: "reply", text: "x".repeat(1001) }, NOW).status, 422);
});

test("replies are capped per ticket", () => {
  let t = ticket();
  for (let i = 0; i < MAX_REPLIES_PER_TICKET; i++) t = applyTicketAction(t, { action: "reply", text: `r${i}` }, NOW).ticket;
  assert.equal(applyTicketAction(t, { action: "reply", text: "one more" }, NOW).status, 422);
});

test("a resolved ticket can't be changed", () => {
  const resolved = applyTicketAction(ticket(), { action: "resolve" }, NOW).ticket;
  assert.equal(applyTicketAction(resolved, { action: "reply", text: "late" }, NOW).status, 409);
  assert.equal(applyTicketAction(resolved, { action: "unneeded" }, NOW).status, 409);
});

test("not needed is recorded once and keeps the ticket open", () => {
  const r = applyTicketAction(ticket(), { action: "unneeded" }, NOW);
  assert.equal(r.ticket.unneeded, true);
  assert.equal(r.ticket.status, "open");
  assert.equal(applyTicketAction(r.ticket, { action: "unneeded" }, NOW).status, 409);
});

test("queue order: open first, then priority, then longest waiting", () => {
  const a = ticket({ id: "a", priority: "normal", created_at: "2026-12-07T09:00:00Z" });
  const b = ticket({ id: "b", priority: "urgent", created_at: "2026-12-07T11:00:00Z" });
  const c = ticket({ id: "c", priority: "normal", created_at: "2026-12-07T08:00:00Z" });
  const d = { ...ticket({ id: "d", priority: "urgent" }), status: "resolved" };
  assert.deepEqual(sortQueue([a, b, c, d]).map((t) => t.id), ["b", "c", "a", "d"]);
});

test("tickets are kept per sandbox", async () => {
  const store = new MemoryApprovalStore();
  await store.saveTicket(ticket());
  await store.saveTicket({ ...ticket(), status: "resolved" }); // same id replaces
  assert.equal((await store.listTickets("sbx-1")).length, 1);
  assert.equal((await store.listTickets("sbx-1"))[0].status, "resolved");
  assert.equal((await store.listTickets("sbx-2")).length, 0);
});
