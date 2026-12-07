"use client";

// The support-team side (PRODUCT_SPEC.md section 3.3): Queue, Approvals, Insights, Settings.
// In this demo the visitor plays the support team, so everything here is scoped to their own
// sandbox. Nothing here moves money: approving a refund changes a demo record only.
import { useCallback, useEffect, useState } from "react";
import { Check, Headphones, Inbox, ShieldCheck, BarChart3, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import InsightsView from "@/components/InsightsView";
import { useWorkspace, type ConsoleTab } from "@/components/workspace-context";
import { ESCALATION_LEVELS, ESCALATION_LEVEL_IDS, type EscalationLevel } from "@/app/lib/escalation-levels";
import tradeoffs from "@/app/lib/escalation-tradeoffs.json";
import type { ApprovalRequest, AuditEvent, RejectReason } from "@/app/lib/approvals";
import type { QueueTicket } from "@/app/lib/queue";

// Kept in step with REJECT_REASONS in app/lib/approvals.ts (that module is server-only)
const REJECT_REASONS: RejectReason[] = ["Needs more information", "Looks like misuse", "Already resolved another way", "Other"];

type Approval = Omit<ApprovalRequest, "sandbox_id">;
type Ticket = Omit<QueueTicket, "sandbox_id">;

// ---- Small shared pieces ---------------------------------------------------------------
const BADGE = {
  wait: "bg-yellow-50 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200",
  ok: "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300",
  bad: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300",
  hi: "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  n: "bg-muted text-muted-foreground",
} as const;

const Badge = ({ kind, children }: { kind: keyof typeof BADGE; children: React.ReactNode }) => (
  <span className={cn("whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", BADGE[kind])}>{children}</span>
);

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

async function send<T>(url: string, method: "PATCH" | "POST", body: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

const ErrorLine = ({ text }: { text: string | null }) => (text ? <p className="text-xs text-red-600 dark:text-red-400">{text}</p> : null);

// ---- Queue -------------------------------------------------------------------------------
const PRIORITY: Record<Ticket["priority"], { label: string; kind: keyof typeof BADGE }> = {
  urgent: { label: "Urgent", kind: "bad" },
  high: { label: "High", kind: "hi" },
  normal: { label: "Normal", kind: "n" },
};

function TicketCard({ ticket, onChanged }: { ticket: Ticket; onChanged: () => void }) {
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = ticket.status === "open";

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await send("/api/tickets", "PATCH", { id: ticket.id, ...body });
      // "Not needed" also goes on the bot reply's record, where Insights counts unneeded hand-offs
      if (body.action === "unneeded" && ticket.reply_id) {
        await send("/api/feedback", "POST", { id: ticket.reply_id, result: "unneeded_handoff", reason: null }).catch(() => {});
      }
      setReplying(false);
      setText("");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2.5 rounded-xl border p-3.5", open ? "border-primary" : "opacity-70")}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge kind={PRIORITY[ticket.priority].kind}>{PRIORITY[ticket.priority].label}</Badge>
        <span className="text-xs text-muted-foreground">
          {ticket.queue} · mood: {ticket.user_mood}
        </span>
        {!open && <Badge kind="ok">Resolved</Badge>}
        {ticket.unneeded && <Badge kind="n">Marked not needed</Badge>}
        <span className="ml-auto rounded-md border px-1.5 py-0.5 text-[11px] text-muted-foreground">Yours</span>
      </div>
      <p className="text-sm font-medium">{ticket.summary}</p>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <div className="text-muted-foreground">Why this priority</div>
          <div>{ticket.priority_reason}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Steps tried</div>
          <div>{ticket.customer_progress ?? "None recorded"}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Why it was handed over</div>
          <div>{ticket.escalation_reason}</div>
        </div>
      </div>
      {ticket.replies.length > 0 && (
        <div className="space-y-1.5 border-t pt-2 text-sm">
          {ticket.replies.map((r) => (
            <div key={r.at}>
              <span className="text-xs font-semibold">Support team · {ago(r.at)}</span>
              <p className="whitespace-pre-wrap">{r.text}</p>
            </div>
          ))}
        </div>
      )}
      {open && replying && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`reply-${ticket.id}`} className="sr-only">
            Reply to the customer
          </label>
          <textarea
            id={`reply-${ticket.id}`}
            rows={3}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="resize-y rounded-lg border bg-background px-3 py-2 text-sm leading-relaxed"
            placeholder="Write to the customer…"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy || !text.trim()} onClick={() => act({ action: "reply", text })}>
              Send reply
            </Button>
            <Button size="sm" variant="outline" disabled={busy || !text.trim()} onClick={() => act({ action: "reply", text, resolve: true })}>
              Send and resolve
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setReplying(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {open && !replying && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setReplying(true)}>
            Reply
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act({ action: "resolve" })}>
            Resolve
          </Button>
          {!ticket.unneeded && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act({ action: "unneeded" })}
              className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              This hand-off wasn&apos;t needed
            </button>
          )}
        </div>
      )}
      <ErrorLine text={error} />
    </div>
  );
}

function QueueTab({ tickets, error, onChanged }: { tickets: Ticket[] | null; error: string | null; onChanged: () => void }) {
  const open = (tickets ?? []).filter((t) => t.status === "open").length;
  return (
    <>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted-foreground">Handed-over tickets, most urgent first</span>
        <span className="text-xs text-muted-foreground">{open} open</span>
      </div>
      <ErrorLine text={error} />
      {tickets && tickets.length === 0 && (
        <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No tickets yet. When the bot hands a conversation over, or you ask for a person, it lands here.
        </div>
      )}
      {tickets?.map((t) => <TicketCard key={t.id} ticket={t} onChanged={onChanged} />)}
    </>
  );
}

// ---- Approvals ---------------------------------------------------------------------------
function ApprovalCard({ approval, onChanged }: { approval: Approval; onChanged: () => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<RejectReason>(REJECT_REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passed = approval.rule.checks.filter((c) => c.passed).length;

  const decide = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await send("/api/approvals", "PATCH", { id: approval.id, ...body });
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      onChanged(); // a refused approval (stale request) is in the history now
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-primary p-4">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[15px] font-semibold">Refund request · {approval.account_label}</div>
        <Badge kind="wait">Waiting for you</Badge>
      </div>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <div className="text-xs text-muted-foreground">Plan</div>
          {approval.plan.replace(/ plan$/, "")}, {approval.billing}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Bought</div>
          {approval.days_since_purchase} {approval.days_since_purchase === 1 ? "day" : "days"} ago
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Prepared by</div>
          the agent
        </div>
      </div>
      {approval.customer_reason && (
        <div className="text-sm">
          <span className="text-xs text-muted-foreground">Customer&apos;s reason: </span>
          {approval.customer_reason}
        </div>
      )}
      <div className="flex flex-col gap-1.5 rounded-lg bg-muted p-3 text-sm">
        <div className="flex justify-between">
          <span className="font-semibold">Rule check</span>
          <span className="font-medium text-green-700 dark:text-green-400">
            Passed {passed} of {approval.rule.checks.length}
          </span>
        </div>
        {approval.rule.checks.map((c) => (
          <div key={c.id} className="flex items-center gap-2">
            {c.passed ? (
              <Check className="h-3.5 w-3.5 text-green-700 dark:text-green-400" aria-label="passed" />
            ) : (
              <X className="h-3.5 w-3.5 text-red-700 dark:text-red-400" aria-label="failed" />
            )}
            <span className="flex-1">{c.label}</span>
            <span className="text-muted-foreground">{c.value}</span>
          </div>
        ))}
      </div>
      <div className="text-xs text-muted-foreground">
        Tools run:{" "}
        {[...approval.tools_run, "request_refund_approval"].map((t, i) => (
          <span key={i}>
            {i > 0 && " → "}
            <span className="font-mono">{t}</span>
          </span>
        ))}
      </div>
      {!rejecting ? (
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => decide({ decision: "approve" })}>
            Approve refund
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => setRejecting(true)}>
            Reject…
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`why-${approval.id}`} className="text-sm">
            Reason
          </label>
          <select
            id={`why-${approval.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value as RejectReason)}
            className="h-10 rounded-lg border bg-background px-2.5 text-sm"
          >
            {REJECT_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <Button variant="destructive" disabled={busy} onClick={() => decide({ decision: "reject", reason })}>
            Reject refund
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setRejecting(false)}>
            Cancel
          </Button>
        </div>
      )}
      <ErrorLine text={error} />
      <p className="border-t pt-2.5 text-xs text-muted-foreground">
        Demo: no real refund is issued. You&apos;re playing both the customer and the support team, so you can see the whole
        loop.
      </p>
    </div>
  );
}

const HISTORY: Partial<Record<AuditEvent["type"], { label: string; kind: keyof typeof BADGE }>> = {
  approved: { label: "Approved", kind: "ok" },
  rejected: { label: "Rejected", kind: "bad" },
  rule_failed: { label: "Not created", kind: "n" },
  decision_refused: { label: "Can't approve", kind: "n" },
};

function ApprovalsTab({ approvals, audit, error, onChanged }: { approvals: Approval[] | null; audit: AuditEvent[]; error: string | null; onChanged: () => void }) {
  const pending = (approvals ?? []).filter((a) => a.status === "pending");
  const history = audit.filter((e) => HISTORY[e.type]);
  return (
    <>
      <ErrorLine text={error} />
      {pending.map((a) => (
        <ApprovalCard key={a.id} approval={a} onChanged={onChanged} />
      ))}
      {approvals && pending.length === 0 && (
        <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No requests waiting. Ask the bot for a refund on the customer side to see one arrive.
        </div>
      )}
      <div className="mt-1.5 flex items-baseline justify-between">
        <span className="text-sm font-semibold">History</span>
        <span className="text-xs text-muted-foreground">Every decision is kept in the audit log</span>
      </div>
      <div className="overflow-hidden rounded-xl border">
        {history.length === 0 && <div className="px-3 py-2.5 text-sm text-muted-foreground">Nothing yet.</div>}
        {history.map((e, i) => (
          <div key={`${e.at}-${i}`} className="flex items-center gap-2.5 border-b px-3 py-2.5 text-sm last:border-b-0">
            <Badge kind={HISTORY[e.type]!.kind}>{HISTORY[e.type]!.label}</Badge>
            <span className="min-w-0 flex-1">
              Refund · account {e.account_id}
              {e.actor === "support_team" && e.type !== "decision_refused" ? " · by you" : ""} · {e.detail.replace(/^Not eligible: /, "rule failed: ")}
            </span>
            <span className="whitespace-nowrap text-xs text-muted-foreground">{ago(e.at)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ---- Settings ----------------------------------------------------------------------------
type LevelResult = {
  run_at: string;
  model: string;
  cases: number;
  must_escalate_cases: number;
  answerable_cases: number;
  handoff_recall_pct: number | null;
  false_handoff_rate_pct: number | null;
  missed_handoffs: number;
  false_handoffs: number;
};
const RESULTS = tradeoffs.levels as Partial<Record<EscalationLevel, LevelResult>>;
const BLURB: Record<EscalationLevel, string> = {
  cautious: "Hands off whenever unsure",
  balanced: "The default",
  resolve_first: "Tries to answer before handing off",
};
const pct = (n: number | null | undefined) => (n == null ? "–" : `${Math.round(n * 10) / 10}%`);

function SettingsTab() {
  const { escalationLevel, setEscalationLevel } = useWorkspace();
  const sample = RESULTS.balanced;
  return (
    <>
      <div>
        <div className="text-sm font-semibold">Handoff policy</div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          How readily the bot hands a customer to a person. A manager&apos;s decision, so it lives here, not in the chat.
          Applies from the next message.
        </p>
      </div>
      <div role="radiogroup" aria-label="Handoff policy" className="overflow-hidden rounded-xl border">
        <div className="grid grid-cols-[2fr_1fr_1fr] bg-muted px-3 py-2 text-xs text-muted-foreground">
          <span>Policy</span>
          <span>Needed hand-offs caught</span>
          <span>Unneeded hand-offs</span>
        </div>
        {ESCALATION_LEVEL_IDS.map((id) => {
          const r = RESULTS[id];
          return (
            <label key={id} className="grid cursor-pointer grid-cols-[2fr_1fr_1fr] items-center border-t px-3 py-2.5 text-sm tabular-nums">
              <span className="flex items-center gap-2">
                <input type="radio" name="policy" checked={escalationLevel === id} onChange={() => setEscalationLevel(id)} />
                <span>
                  <span className="font-medium">{ESCALATION_LEVELS[id].name}</span>
                  <br />
                  <span className="text-xs text-muted-foreground">{BLURB[id]}</span>
                </span>
              </span>
              <span>{r ? `${pct(r.handoff_recall_pct)} (${r.must_escalate_cases - r.missed_handoffs}/${r.must_escalate_cases})` : "Not measured"}</span>
              <span>{r ? `${pct(r.false_handoff_rate_pct)} (${r.false_handoffs}/${r.answerable_cases})` : "–"}</span>
            </label>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">
        {sample
          ? `Measured on ${sample.cases} hand-labelled conversations with the account tools on (${sample.model}, ${sample.run_at.slice(0, 10)}). Small sample: read the gaps between policies, not the exact percentages.`
          : "Not measured yet."}
      </p>
      <div className="mt-2">
        <div className="text-sm font-semibold">Refund rule</div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Fixed in code; the agent can&apos;t change it. A made-up demo rule, not Wix&apos;s refund policy.
        </p>
      </div>
      <ol className="flex flex-col gap-1.5 rounded-lg bg-muted p-3 text-sm">
        {[
          "A premium site plan (not a domain or a third-party app)",
          "Bought or renewed 14 days ago or less",
          "Not already refunded",
          "No refund in the past 12 months (one refund a year)",
        ].map((t, i) => (
          <li key={t} className="flex gap-2.5">
            <span className="w-3 text-muted-foreground">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        Every refund that passes still needs a person to approve it. Disputed or duplicate charges skip the rule and go to
        a person.
      </p>
    </>
  );
}

// ---- The console -------------------------------------------------------------------------
const TABS: { id: ConsoleTab; label: string; Icon: typeof Inbox }[] = [
  { id: "queue", label: "Queue", Icon: Inbox },
  { id: "approvals", label: "Approvals", Icon: ShieldCheck },
  { id: "insights", label: "Insights", Icon: BarChart3 },
  { id: "settings", label: "Settings", Icon: SlidersHorizontal },
];

export default function SupportConsole() {
  const { tab, setTab, version, counts, setCounts } = useWorkspace();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [approvals, setApprovals] = useState<Approval[] | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [approvalsError, setApprovalsError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const reload = useCallback(() => setReloads((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    const load = async <T,>(url: string): Promise<T> => {
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      return data as T;
    };
    load<{ tickets: Ticket[] }>("/api/tickets")
      .then((d) => !cancelled && (setTickets(d.tickets), setQueueError(null)))
      .catch((e: Error) => !cancelled && setQueueError(e.message));
    load<{ approvals: Approval[]; audit: AuditEvent[] }>("/api/approvals")
      .then((d) => !cancelled && (setApprovals(d.approvals), setAudit(d.audit), setApprovalsError(null)))
      .catch((e: Error) => !cancelled && setApprovalsError(e.message));
    return () => {
      cancelled = true;
    };
  }, [version, reloads]);

  // Counts for the tabs and the role switch
  useEffect(() => {
    const queue = (tickets ?? []).filter((t) => t.status === "open").length;
    const pending = (approvals ?? []).filter((a) => a.status === "pending").length;
    if (queue !== counts.queue || pending !== counts.approvals) setCounts({ queue, approvals: pending });
  }, [tickets, approvals, counts, setCounts]);

  const count: Partial<Record<ConsoleTab, number>> = { queue: counts.queue, approvals: counts.approvals };

  return (
    <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b py-2 pl-4 pr-3">
        <div className="flex items-center gap-2">
          <Headphones className="h-4 w-4" aria-hidden="true" />
          <span className="text-sm font-semibold">Support team</span>
        </div>
        <div role="tablist" aria-label="Support team views" className="flex gap-1 rounded-lg bg-muted p-1">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors",
                tab === id ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
              {!!count[id] && (
                <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">
                  {count[id]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto", tab === "insights" ? "pt-4" : "p-4")}>
        {tab === "queue" && <QueueTab tickets={tickets} error={queueError} onChanged={reload} />}
        {tab === "approvals" && <ApprovalsTab approvals={approvals} audit={audit} error={approvalsError} onChanged={reload} />}
        {tab === "insights" && <InsightsView />}
        {tab === "settings" && <SettingsTab />}
      </div>
    </Card>
  );
}
