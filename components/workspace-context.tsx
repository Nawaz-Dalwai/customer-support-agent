"use client";

// State the customer chat and the support-team console share (PRODUCT_SPEC.md section 3):
// the handoff policy (set in Settings, used by the chat), the demo account, which side is shown
// below 1100px, the console's tab, and the visitor's tickets and refund requests. Both sides read
// the same data, so a decision on the support-team side shows up in the chat at once. While
// something is waiting, the data is reloaded every POLL_MS (only while the tab is visible, and for
// at most POLL_FOR_MS), in case the visitor has the demo open in two tabs.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_ESCALATION_LEVEL, ESCALATION_LEVEL_IDS, type EscalationLevel } from "@/app/lib/escalation-levels";
import type { ApprovalRequest, AuditEvent } from "@/app/lib/approvals";
import type { QueueTicket, TicketAction } from "@/app/lib/queue";
import { sampleTickets, type SampleTicket } from "@/app/lib/sample-queue";
import { SCENARIOS, type ScenarioId } from "@/app/lib/scenarios";

export type Pane = "customer" | "team";
export type ConsoleTab = "queue" | "approvals" | "insights" | "settings";
export type DemoAccount = "A12" | "A14";
export type Approval = Omit<ApprovalRequest, "sandbox_id">;
export type Ticket = Omit<QueueTicket, "sandbox_id"> & { sample?: true };

export const DEMO_ACCOUNT_LABELS: Record<DemoAccount, string> = {
  A12: "Demo account A12 · Premium plan · mock data",
  A14: "Demo account A14 · Premium plan · mock data",
};

const POLL_MS = 10_000;
const POLL_FOR_MS = 10 * 60_000;
const POLICY_KEY = "csa-handoff-policy";

interface WorkspaceState {
  escalationLevel: EscalationLevel;
  setEscalationLevel: (level: EscalationLevel) => void;
  demoAccount: DemoAccount;
  // Guided walkthrough: the chat starts a fresh conversation when `scenario.nonce` changes
  scenario: { id: ScenarioId; nonce: number } | null;
  startScenario: (id: ScenarioId) => void;
  // Published by the chat, so the scenario buttons know when a question can't be sent
  chatState: { busy: boolean; blocked: boolean };
  setChatState: (state: { busy: boolean; blocked: boolean }) => void;
  pane: Pane;
  setPane: (pane: Pane) => void;
  tab: ConsoleTab;
  setTab: (tab: ConsoleTab) => void;
  // The visitor's own items (from the server) and the browser-only samples
  tickets: Ticket[] | null; // own tickets first in the server's order, then samples
  approvals: Approval[] | null;
  audit: AuditEvent[];
  queueError: string | null;
  approvalsError: string | null;
  reload: () => void; // after the chat creates something or the support team acts
  actOnSample: (id: string, act: TicketAction) => void;
  counts: { queue: number; approvals: number }; // own items waiting (samples aren't counted)
  customerUpdated: boolean; // the support team acted while the customer side was hidden
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

async function load<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

// Changes when the support team does something the customer would see
const customerSignature = (tickets: Ticket[], approvals: Approval[]) =>
  [
    ...approvals.filter((a) => a.status !== "pending").map((a) => `${a.id}:${a.status}`),
    ...tickets.filter((t) => !t.sample).map((t) => `${t.id}:${t.status}:${t.replies.length}`),
  ].join("|");

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [escalationLevel, setLevel] = useState<EscalationLevel>(DEFAULT_ESCALATION_LEVEL);
  const [pane, setPane] = useState<Pane>("customer");
  const [demoAccount, setDemoAccount] = useState<DemoAccount>("A12");
  const [scenario, setScenario] = useState<{ id: ScenarioId; nonce: number } | null>(null);
  const [chatState, setChatStateRaw] = useState({ busy: false, blocked: false });
  const setChatState = useCallback(
    (next: { busy: boolean; blocked: boolean }) =>
      setChatStateRaw((cur) => (cur.busy === next.busy && cur.blocked === next.blocked ? cur : next)),
    [],
  );
  const [tab, setTab] = useState<ConsoleTab>("queue");
  const [ownTickets, setOwnTickets] = useState<Ticket[] | null>(null);
  const [samples, setSamples] = useState<SampleTicket[]>([]);
  const [approvals, setApprovals] = useState<Approval[] | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [approvalsError, setApprovalsError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [seenSignature, setSeenSignature] = useState("");
  const pollUntil = useRef(0);

  // The policy is a manager's setting: keep it across reloads in this browser
  useEffect(() => {
    const saved = localStorage.getItem(POLICY_KEY);
    if (saved && (ESCALATION_LEVEL_IDS as string[]).includes(saved)) setLevel(saved as EscalationLevel);
    setSamples(sampleTickets()); // after mount: their times are relative to now
  }, []);
  const setEscalationLevel = useCallback((level: EscalationLevel) => {
    setLevel(level);
    localStorage.setItem(POLICY_KEY, level);
  }, []);

  const reload = useCallback(() => {
    pollUntil.current = Date.now() + POLL_FOR_MS;
    setReloads((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    load<{ tickets: Ticket[] }>("/api/tickets")
      .then((d) => !cancelled && (setOwnTickets(d.tickets), setQueueError(null)))
      .catch((e: Error) => !cancelled && setQueueError(e.message));
    load<{ approvals: Approval[]; audit: AuditEvent[] }>("/api/approvals")
      .then((d) => !cancelled && (setApprovals(d.approvals), setAudit(d.audit), setApprovalsError(null)))
      .catch((e: Error) => !cancelled && setApprovalsError(e.message));
    return () => {
      cancelled = true;
    };
  }, [reloads]);

  const counts = useMemo(
    () => ({
      queue: (ownTickets ?? []).filter((t) => t.status === "open").length,
      approvals: (approvals ?? []).filter((a) => a.status === "pending").length,
    }),
    [ownTickets, approvals],
  );

  // Poll while something is waiting, the tab is visible, and the last activity was recent
  const waiting = counts.queue + counts.approvals > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() < pollUntil.current) setReloads((n) => n + 1);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting]);

  const actOnSample = useCallback((id: string, act: TicketAction) => {
    const at = new Date().toISOString();
    setSamples((list) =>
      list.map((t) => {
        if (t.id !== id || t.status === "resolved") return t;
        if (act.action === "reply" && act.text.trim())
          return { ...t, replies: [...t.replies, { at, text: act.text.trim() }], status: act.resolve ? "resolved" : "open", updated_at: at };
        if (act.action === "resolve") return { ...t, status: "resolved", updated_at: at };
        if (act.action === "unneeded") return { ...t, unneeded: true, updated_at: at };
        return t;
      }),
    );
  }, []);

  const tickets = useMemo(() => (ownTickets ? [...ownTickets, ...samples] : null), [ownTickets, samples]);

  // A scenario switches to its demo account, shows the customer side and the relevant team view
  const startScenario = useCallback((id: ScenarioId) => {
    const sc = SCENARIOS.find((x) => x.id === id);
    if (!sc) return;
    setDemoAccount(sc.account);
    setPane("customer");
    setTab(sc.tab);
    setScenario((cur) => ({ id, nonce: (cur?.nonce ?? 0) + 1 }));
  }, []);

  // "updated" on the Customer switch: the support team acted since the customer side was last shown
  const signature = customerSignature(ownTickets ?? [], approvals ?? []);
  useEffect(() => {
    if (pane === "customer") setSeenSignature(signature);
  }, [pane, signature]);
  const customerUpdated = pane === "team" && signature !== seenSignature;

  const value = useMemo(
    () => ({
      escalationLevel,
      setEscalationLevel,
      demoAccount,
      scenario,
      startScenario,
      chatState,
      setChatState,
      pane,
      setPane,
      tab,
      setTab,
      tickets,
      approvals,
      audit,
      queueError,
      approvalsError,
      reload,
      actOnSample,
      counts,
      customerUpdated,
    }),
    [escalationLevel, setEscalationLevel, demoAccount, scenario, startScenario, chatState, setChatState, pane, tab, tickets, approvals, audit, queueError, approvalsError, reload, actOnSample, counts, customerUpdated],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
