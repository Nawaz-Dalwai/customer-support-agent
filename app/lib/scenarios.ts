// The guided walkthrough (PRODUCT_SPEC.md section 3.4): one click starts a fresh chat on the
// scenario's demo account and sends its question. Reviewers give a portfolio about two minutes.
export type ScenarioId = "routine" | "lookup" | "refund" | "refund_no";

export interface Scenario {
  id: ScenarioId;
  label: string;
  account: "A12" | "A14";
  tab: "queue" | "approvals"; // the support-team view that shows what happens next
  question: string;
}

export const SCENARIOS: Scenario[] = [
  {
    // The bot answers alone from the help articles
    id: "routine",
    label: "Routine question",
    account: "A12",
    tab: "queue",
    question: "How do I connect a domain I bought somewhere else to my site?",
  },
  {
    // The bot calls a read-only tool on the customer's account
    id: "lookup",
    label: "Lookup",
    account: "A12",
    tab: "queue",
    question: "When does my Premium plan renew?",
  },
  {
    // Eligible: a request reaches Approvals; the visitor approves it as the support team.
    // Worded as a request, not a question, so the bot sends it without asking first.
    id: "refund",
    label: "Refund",
    account: "A12",
    tab: "approvals",
    question: "I upgraded to Premium last week and it isn't what I need. Please refund it.",
  },
  {
    // Not eligible (bought 112 days ago): no request is created; the bot explains and offers a person
    id: "refund_no",
    label: "Refund – not eligible",
    account: "A14",
    tab: "approvals",
    question: "I'd like a refund for my Premium plan, please. I bought it in August.",
  },
];
