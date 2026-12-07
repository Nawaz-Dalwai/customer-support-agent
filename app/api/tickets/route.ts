// The support team's Queue (PRODUCT_SPEC.md section 3.3): the tickets handed over in this
// visitor's sandbox. GET lists them, most urgent first; PATCH replies, resolves, or marks a
// hand-off as not needed. Scoped to the sandbox cookie: a visitor only sees their own tickets.
import { z } from "zod/v4";
import { getApprovalStore } from "@/app/lib/approvals-redis";
import { MAX_REPLY_CHARS, applyTicketAction, sortQueue } from "@/app/lib/queue";
import { existingSandbox } from "@/app/lib/sandbox";

export const dynamic = "force-dynamic";

const strip = <T extends { sandbox_id: string }>({ sandbox_id: _omit, ...rest }: T) => rest;

export async function GET(req: Request) {
  const sandboxId = existingSandbox(req);
  if (!sandboxId) return Response.json({ tickets: [] });
  try {
    const tickets = sortQueue(await getApprovalStore().listTickets(sandboxId));
    return Response.json({ tickets: tickets.map(strip) });
  } catch (error) {
    console.error("Tickets not loaded:", error);
    return Response.json({ error: "The queue is unavailable right now" }, { status: 503 });
  }
}

const ticketId = z.string().min(1).max(40);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ id: ticketId, action: z.literal("reply"), text: z.string().max(MAX_REPLY_CHARS), resolve: z.boolean().optional() }),
  z.object({ id: ticketId, action: z.literal("resolve") }),
  z.object({ id: ticketId, action: z.literal("unneeded") }),
]);

export async function PATCH(req: Request) {
  const sandboxId = existingSandbox(req);
  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  if (!sandboxId) return Response.json({ error: "No such ticket in this sandbox." }, { status: 404 });

  try {
    const store = getApprovalStore();
    const ticket = (await store.listTickets(sandboxId)).find((t) => t.id === parsed.data.id);
    if (!ticket) return Response.json({ error: "No such ticket in this sandbox." }, { status: 404 });
    const { id: _id, ...act } = parsed.data;
    const result = applyTicketAction(ticket, act, new Date());
    if (!result.ok) return Response.json({ error: result.message }, { status: result.status });
    await store.saveTicket(result.ticket);
    return Response.json({ ticket: strip(result.ticket) });
  } catch (error) {
    console.error("Ticket not updated:", error);
    return Response.json({ error: "The queue is unavailable right now" }, { status: 503 });
  }
}
