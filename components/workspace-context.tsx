"use client";

// State the customer chat and the support-team console share (PRODUCT_SPEC.md section 3):
// the handoff policy (set in Settings, used by the chat), the demo account, which side is shown
// below 1100px, the console's tab, and the counts of items waiting. `version` goes up whenever
// the chat creates something (a ticket or a refund request) so the console reloads.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_ESCALATION_LEVEL, ESCALATION_LEVEL_IDS, type EscalationLevel } from "@/app/lib/escalation-levels";

export type Pane = "customer" | "team";
export type ConsoleTab = "queue" | "approvals" | "insights" | "settings";
export type DemoAccount = "A12" | "A14";

export const DEMO_ACCOUNT_LABELS: Record<DemoAccount, string> = {
  A12: "Demo account A12 · Premium plan · mock data",
  A14: "Demo account A14 · Premium plan · mock data",
};

interface WorkspaceState {
  escalationLevel: EscalationLevel;
  setEscalationLevel: (level: EscalationLevel) => void;
  demoAccount: DemoAccount;
  pane: Pane;
  setPane: (pane: Pane) => void;
  tab: ConsoleTab;
  setTab: (tab: ConsoleTab) => void;
  version: number;
  notifyChanged: () => void;
  counts: { queue: number; approvals: number };
  setCounts: (counts: { queue: number; approvals: number }) => void;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);
const POLICY_KEY = "csa-handoff-policy";

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [escalationLevel, setLevel] = useState<EscalationLevel>(DEFAULT_ESCALATION_LEVEL);
  const [pane, setPane] = useState<Pane>("customer");
  const [tab, setTab] = useState<ConsoleTab>("queue");
  const [version, setVersion] = useState(0);
  const [counts, setCounts] = useState({ queue: 0, approvals: 0 });

  // The policy is a manager's setting: keep it across reloads in this browser
  useEffect(() => {
    const saved = localStorage.getItem(POLICY_KEY);
    if (saved && (ESCALATION_LEVEL_IDS as string[]).includes(saved)) setLevel(saved as EscalationLevel);
  }, []);
  const setEscalationLevel = useCallback((level: EscalationLevel) => {
    setLevel(level);
    localStorage.setItem(POLICY_KEY, level);
  }, []);
  const notifyChanged = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo(
    () => ({
      escalationLevel,
      setEscalationLevel,
      demoAccount: "A12" as DemoAccount, // the guided walkthrough (build step 7) switches accounts
      pane,
      setPane,
      tab,
      setTab,
      version,
      notifyChanged,
      counts,
      setCounts,
    }),
    [escalationLevel, setEscalationLevel, pane, tab, version, notifyChanged, counts],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
