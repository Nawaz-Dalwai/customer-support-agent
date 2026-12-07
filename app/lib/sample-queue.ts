// Sample items for the support-team side (PRODUCT_SPEC.md sections 3.3 and 6.1), so the Queue and
// the Approvals history are never empty, and the support-team side still works when the monthly
// Claude budget is used up. Made-up, labelled "Sample", kept in the browser only: acting on a
// sample changes nothing on the server.
import type { AuditEvent } from "./approvals";
import type { QueueTicket } from "./queue";

export type SampleTicket = Omit<QueueTicket, "sandbox_id"> & { sample: true };

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export function sampleTickets(): SampleTicket[] {
  return [
    {
      sample: true,
      id: "SAMPLE-1",
      created_at: hoursAgo(1),
      updated_at: hoursAgo(1),
      queue: "Technical Support",
      priority: "urgent",
      priority_reason: "Mentions a launch today",
      escalation_reason: "The steps didn't fix it and the customer asked for a person",
      user_mood: "negative",
      categories: ["technical"],
      summary: "Site shows an error after publishing; the customer has a launch today.",
      transcript: [],
      requested_by: "visitor",
      customer_progress: "Did 2 of 4 steps, then said they didn't work",
      reply_id: null,
      status: "open",
      replies: [],
      unneeded: false,
    },
    {
      sample: true,
      id: "SAMPLE-2",
      created_at: hoursAgo(5),
      updated_at: hoursAgo(5),
      queue: "Domains & Email",
      priority: "normal",
      priority_reason: "No urgency signs",
      escalation_reason: "The answer didn't cover the customer's situation",
      user_mood: "neutral",
      categories: ["domains_email"],
      summary: "Domain connected 2 days ago but still not showing the site.",
      transcript: [],
      requested_by: "visitor",
      customer_progress: "Did 3 of 3 steps",
      reply_id: null,
      status: "open",
      replies: [],
      unneeded: false,
    },
  ];
}

export type SampleAuditEvent = AuditEvent & { sample: true };

export function sampleHistory(): SampleAuditEvent[] {
  return [
    { sample: true, at: hoursAgo(26), type: "rejected", actor: "support_team", account_id: "S3", approval_id: null, detail: "Rejected: Needs more information" },
    { sample: true, at: hoursAgo(30), type: "approved", actor: "support_team", account_id: "S1", approval_id: null, detail: "Refund approved (demo: no real refund issued)" },
  ];
}
