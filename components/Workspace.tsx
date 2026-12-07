"use client";

// The page layout (PRODUCT_SPEC.md section 3.1): customer chat on the left and the support-team
// console on the right at 1100px and wider; below that, a "Customer / Support team" switch shows
// one side at a time, with a count of items waiting on the Support team side.
import { cn } from "@/lib/utils";
import ChatArea from "@/components/ChatArea";
import TopNavBar from "@/components/TopNavBar";
import { SCENARIOS } from "@/app/lib/scenarios";
import SupportConsole from "@/components/SupportConsole";
import { WorkspaceProvider, useWorkspace, type Pane } from "@/components/workspace-context";

// "Try a scenario": three one-click scenarios plus the ineligible refund
function ScenarioBar() {
  const { scenario, startScenario, chatState } = useWorkspace();
  const disabled = chatState.busy || chatState.blocked;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Try a scenario">
      <span className="text-sm text-muted-foreground">Try a scenario</span>
      {SCENARIOS.map((sc) => (
        <button
          key={sc.id}
          type="button"
          disabled={disabled}
          onClick={() => startScenario(sc.id)}
          aria-pressed={scenario?.id === sc.id}
          className={cn(
            "h-9 rounded-md border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            scenario?.id === sc.id ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
          )}
        >
          {sc.label}
        </button>
      ))}
      <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
    </div>
  );
}

function RoleSwitch() {
  const { pane, setPane, counts, customerUpdated } = useWorkspace();
  const waiting = counts.queue + counts.approvals;
  const seg = (id: Pane) =>
    cn(
      "h-10 rounded-md text-sm font-medium transition-colors",
      pane === id ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div role="tablist" aria-label="Choose a role" className="mx-4 mb-3 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 min-[1100px]:hidden">
      <button role="tab" aria-selected={pane === "customer"} className={seg("customer")} onClick={() => setPane("customer")}>
        Customer
        {customerUpdated && <span className="text-xs font-medium text-green-700 dark:text-green-400"> · updated</span>}
      </button>
      <button role="tab" aria-selected={pane === "team"} className={seg("team")} onClick={() => setPane("team")}>
        Support team
        {waiting > 0 && (
          <span className="ml-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">
            {waiting}
          </span>
        )}
      </button>
    </div>
  );
}

function Panes() {
  const { pane } = useWorkspace();
  return (
    <main className="flex min-h-0 flex-1 gap-4 px-4 pb-4">
      <section
        aria-label="Customer chat"
        className={cn("flex min-h-0 min-w-0 flex-1 flex-col", pane !== "customer" && "max-[1099px]:hidden")}
      >
        <ChatArea />
      </section>
      <section
        aria-label="Support team console"
        className={cn("flex min-h-0 min-w-0 flex-1 flex-col", pane !== "team" && "max-[1099px]:hidden")}
      >
        <SupportConsole />
      </section>
    </main>
  );
}

export default function Workspace() {
  return (
    <WorkspaceProvider>
      <TopNavBar>
        <ScenarioBar />
      </TopNavBar>
      <RoleSwitch />
      <Panes />
    </WorkspaceProvider>
  );
}
