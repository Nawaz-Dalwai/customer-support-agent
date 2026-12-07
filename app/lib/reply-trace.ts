// What happened inside one reply, step by step (PRODUCT_SPEC.md section 4.6, build step 8), and
// the Insights numbers built from it: how often each tool worked first time, and how refund checks
// and the support team's decisions turned out. Pure functions, so the unit tests can import them.

export type TraceKind = "search" | "model" | "tool";

export interface TraceStep {
  kind: TraceKind;
  step: string; // "search_help", "claude_call" or the tool name
  ok: boolean;
  detail: string; // one short line, e.g. "6 article chunks found" or "passed 3 of 3"
  ms: number;
  // tool steps
  input?: unknown; // the arguments Claude sent
  attempts?: number; // 2 = the first try failed and the retry ran
  invalid_input?: boolean;
  // model steps
  call?: number; // 1-based Claude call number within the reply
  input_tokens?: number;
  output_tokens?: number;
  cost_usd?: number | null; // list-price estimate for this call alone
  stop_reason?: string | null;
}

// Refund activity in one reply, and later the support team's decision on the request it made
export interface ReplyRefund {
  rule_checked: boolean;
  rule_passed: boolean | null; // null when the rule was not checked in this reply
  request_id: string | null; // the RF-XXXXXX request this reply sent to Approvals
  decision: "approved" | "rejected" | null; // null until a person decides (or no request)
  reject_reason: string | null;
  decided_at: string | null;
}

export interface ToolCallRecord {
  name: string;
  ok: boolean;
  attempts: number;
  ms: number;
  invalid_input: boolean;
}

const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : null);
const median = (xs: number[]) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};

/** Per tool: calls, worked first time, worked on the retry, failed, bad arguments, median time. */
export function toolStats(rs: { tool_calls?: ToolCallRecord[] }[]) {
  const calls = rs.flatMap((r) => r.tool_calls ?? []);
  const group = (cs: ToolCallRecord[]) => {
    const firstTry = cs.filter((c) => c.ok && c.attempts <= 1).length;
    return {
      calls: cs.length,
      first_try_ok: firstTry,
      retried_ok: cs.filter((c) => c.ok && c.attempts > 1).length,
      failed: cs.filter((c) => !c.ok && !c.invalid_input).length,
      invalid_input: cs.filter((c) => c.invalid_input).length,
      first_try_pct: pct(firstTry, cs.length),
      median_ms: median(cs.map((c) => c.ms)),
    };
  };
  const names = [...new Set(calls.map((c) => c.name))];
  const byTool = Object.fromEntries(
    names
      .map((n) => [n, group(calls.filter((c) => c.name === n))] as const)
      .sort((a, b) => b[1].calls - a[1].calls),
  );
  return {
    replies_with_tools: rs.filter((r) => (r.tool_calls ?? []).length > 0).length,
    overall: group(calls),
    by_tool: byTool,
  };
}

/** Refund rule results beside what the support team decided on the requests that followed. */
export function refundStats(rs: { refund?: ReplyRefund }[]) {
  const refunds = rs.map((r) => r.refund).filter((x): x is ReplyRefund => !!x);
  const checked = refunds.filter((x) => x.rule_checked);
  const passed = checked.filter((x) => x.rule_passed).length;
  const requests = refunds.filter((x) => x.request_id);
  const approved = requests.filter((x) => x.decision === "approved").length;
  const rejected = requests.filter((x) => x.decision === "rejected");
  const rejectReasons: Record<string, number> = {};
  for (const x of rejected) {
    const k = x.reject_reason ?? "Other";
    rejectReasons[k] = (rejectReasons[k] ?? 0) + 1;
  }
  return {
    rule_checks: checked.length,
    rule_passed: passed,
    rule_failed: checked.length - passed,
    rule_passed_pct: pct(passed, checked.length),
    // passed the rule but no request was made (the customer only asked, or the daily limit hit)
    passed_without_request: checked.filter((x) => x.rule_passed && !x.request_id).length,
    requests: requests.length,
    approved,
    rejected: rejected.length,
    pending: requests.length - approved - rejected.length,
    approved_pct_of_decided: pct(approved, approved + rejected.length),
    reject_reasons: rejectReasons,
  };
}
