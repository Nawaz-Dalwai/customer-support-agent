// Unit tests for what the bot is told about the support team's actions (app/lib/support-records.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { describeSupportRecords } from "../app/lib/support-records.ts";

const approval = (over = {}) => ({
  id: "RF-ABC123",
  sandbox_id: "sbx",
  account_id: "A12",
  plan: "Premium plan",
  status: "pending",
  created_at: "2026-12-07T10:00:00Z",
  decided_at: null,
  reject_reason: null,
  ...over,
});
const ticket = (over = {}) => ({ id: "SUP-1", queue: "Billing", status: "open", replies: [], ...over });

test("nothing to say: null", () => {
  assert.equal(describeSupportRecords([], [], "A12"), null);
});

test("approved, rejected and pending requests are described", () => {
  const text = describeSupportRecords(
    [
      approval({ id: "RF-000001", status: "approved", decided_at: "2026-12-07T11:00:00Z" }),
      approval({ id: "RF-000002", status: "rejected", decided_at: "2026-12-07T11:00:00Z", reject_reason: "Looks like misuse" }),
      approval({ id: "RF-000003" }),
    ],
    [],
    "A12",
  );
  assert.match(text, /RF-000001 \(Premium plan\): approved by the support team on 2026-12-07/);
  assert.match(text, /RF-000002 .*rejected.*Reason: Looks like misuse/);
  assert.match(text, /RF-000003 .*waiting for the support team/);
});

test("only the current demo account's requests", () => {
  assert.equal(describeSupportRecords([approval({ account_id: "A14" })], [], "A12"), null);
});

test("tickets: state and the team's replies", () => {
  const text = describeSupportRecords([], [ticket({ replies: [{ at: "x", text: "Hi there" }] }), ticket({ id: "SUP-2", status: "resolved" })], "A12");
  assert.match(text, /SUP-1 \(Billing\): open, the support team has replied/);
  assert.match(text, /The support team wrote: "Hi there"/);
  assert.match(text, /SUP-2 \(Billing\): resolved/);
});
