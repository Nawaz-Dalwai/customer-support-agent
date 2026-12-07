// The support team's side of refunds (PRODUCT_SPEC.md section 4.5). GET lists this sandbox's
// refund requests and audit log; PATCH approves or rejects one. The chat agent has no tool for
// this route: only a person (the visitor, playing the support team in the demo) can decide.
// Approving changes a demo record only; no money moves.
import { z } from "zod/v4";
import { getAccount } from "@/app/lib/mock-accounts";
import { REJECT_REASONS, decideRefundRequest } from "@/app/lib/approvals";
import { getApprovalStore } from "@/app/lib/approvals-redis";
import { existingSandbox } from "@/app/lib/sandbox";
import { saveRefundDecision } from "@/app/lib/signals";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sandboxId = existingSandbox(req);
  if (!sandboxId) return Response.json({ approvals: [], audit: [] });
  try {
    const store = getApprovalStore();
    const [approvals, audit] = await Promise.all([store.listApprovals(sandboxId), store.listAudit(sandboxId)]);
    // The sandbox id stays server-side
    return Response.json({
      approvals: approvals.map(({ sandbox_id: _omit, ...a }) => a),
      audit,
    });
  } catch (error) {
    console.error("Approvals not loaded:", error);
    return Response.json({ error: "Approvals are unavailable right now" }, { status: 503 });
  }
}

const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ id: z.string().regex(/^RF-[0-9A-F]{6}$/), decision: z.literal("approve") }),
  z.object({ id: z.string().regex(/^RF-[0-9A-F]{6}$/), decision: z.literal("reject"), reason: z.enum(REJECT_REASONS) }),
]);

export async function PATCH(req: Request) {
  const sandboxId = existingSandbox(req);
  const parsed = decisionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  if (!sandboxId) return Response.json({ error: "No such request in this sandbox." }, { status: 404 });

  try {
    const store = getApprovalStore();
    const approval = (await store.listApprovals(sandboxId)).find((a) => a.id === parsed.data.id);
    const now = new Date();
    const result = await decideRefundRequest({
      store,
      sandboxId,
      approvalId: parsed.data.id,
      decision: parsed.data.decision,
      rejectReason: parsed.data.decision === "reject" ? parsed.data.reason : undefined,
      account: approval ? getAccount(approval.account_id, now) : undefined,
      now,
    });
    if (!result.ok) return Response.json({ error: result.message }, { status: result.status });
    // Add the decision to the Insights record of the reply that made the request
    if (result.approval.reply_id && result.approval.status !== "pending") {
      await saveRefundDecision(result.approval.reply_id, {
        decision: result.approval.status,
        reject_reason: result.approval.reject_reason,
        decided_at: result.approval.decided_at,
      }).catch((error) => console.error("Refund decision not added to the reply record:", error));
    }
    const { sandbox_id: _omit, ...decided } = result.approval;
    return Response.json({ approval: decided });
  } catch (error) {
    console.error("Decision not saved:", error);
    return Response.json({ error: "Approvals are unavailable right now" }, { status: 503 });
  }
}
