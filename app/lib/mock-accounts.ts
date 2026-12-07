// Mock account database for the v2 demo (PRODUCT_SPEC.md section 4).
// Everything here is made up: no real customer, plan price or payment data, and no card or bank
// details anywhere. Dates are stored as "days ago" and turned into real dates against the current
// time, so the demo cases stay eligible or ineligible however long the demo runs.

export type ProductType = "premium_site_plan" | "domain" | "app";

export interface Purchase {
  id: string;
  product: ProductType;
  name: string; // e.g. "Premium plan" or "mybakery.com"
  billing: "monthly" | "yearly";
  purchasedAt: string; // ISO date of the purchase or latest renewal
  renewsOn: string; // ISO date of the next renewal
  refundedAt: string | null; // ISO date, when this purchase was refunded
}

export type DomainStatus = "connected" | "pending_dns" | "expired";

export interface Domain {
  name: string;
  status: DomainStatus; // connected: shows the site; pending_dns: DNS records not pointing here yet
  since: string; // ISO date the status last changed
}

export interface Account {
  id: string;
  label: string; // shown in the UI, e.g. "Demo account A12"
  sample: boolean; // true for the labelled sample accounts behind the sample tickets
  purchases: Purchase[];
  domains: Domain[];
}

interface PurchaseSeed {
  id: string;
  product: ProductType;
  name: string;
  billing: "monthly" | "yearly";
  daysAgo: number; // days since purchase or latest renewal
  refundedDaysAgo?: number;
}

interface DomainSeed {
  name: string;
  status: DomainStatus;
  sinceDaysAgo: number;
}

interface AccountSeed {
  id: string;
  label: string;
  sample?: boolean;
  note: string; // what this account is for: walkthrough, sample ticket or rule edge case
  purchases: PurchaseSeed[];
  domains?: DomainSeed[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Accounts used by the walkthrough and sample tickets come first, then one account per rule edge
// case. The rule's unit tests (tests/refund-rule.test.ts) run against these same accounts.
export const ACCOUNT_SEEDS: AccountSeed[] = [
  {
    id: "A12",
    label: "Demo account A12",
    note: "Walkthrough 'Refund': eligible",
    purchases: [{ id: "A12-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 6 }],
    domains: [{ name: "lunabakery.com", status: "pending_dns", sinceDaysAgo: 2 }],
  },
  {
    id: "A14",
    label: "Demo account A14",
    note: "Walkthrough 'Refund – not eligible': bought 112 days ago",
    purchases: [{ id: "A14-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 112 }],
    domains: [
      { name: "northfieldyoga.com", status: "connected", sinceDaysAgo: 100 },
      { name: "northfieldyoga.net", status: "expired", sinceDaysAgo: 20 },
    ],
  },
  {
    id: "S1",
    label: "Sample account S1",
    sample: true,
    note: "Sample history row: approved refund",
    purchases: [{ id: "S1-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 3 }],
  },
  {
    id: "S3",
    label: "Sample account S3",
    sample: true,
    note: "Sample history row: rejected by the support team",
    purchases: [{ id: "S3-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 9 }],
  },
  {
    id: "E01",
    label: "Edge case E01",
    note: "Exactly 14 days: eligible (the window includes day 14)",
    purchases: [{ id: "E01-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 14 }],
  },
  {
    id: "E02",
    label: "Edge case E02",
    note: "15 days: not eligible",
    purchases: [{ id: "E02-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 15 }],
  },
  {
    id: "E03",
    label: "Edge case E03",
    note: "Domain, bought yesterday: not eligible (not a site plan)",
    purchases: [{ id: "E03-domain", product: "domain", name: "mybakery.com", billing: "yearly", daysAgo: 1 }],
  },
  {
    id: "E04",
    label: "Edge case E04",
    note: "Third-party app: not eligible",
    purchases: [{ id: "E04-app", product: "app", name: "Booking app", billing: "monthly", daysAgo: 2 }],
  },
  {
    id: "E05",
    label: "Edge case E05",
    note: "This purchase already refunded: not eligible",
    purchases: [{ id: "E05-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 5, refundedDaysAgo: 2 }],
  },
  {
    id: "E06",
    label: "Edge case E06",
    note: "Another purchase refunded 200 days ago: not eligible (one refund a year)",
    purchases: [
      { id: "E06-old", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 230, refundedDaysAgo: 200 },
      { id: "E06-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 4 },
    ],
  },
  {
    id: "E07",
    label: "Edge case E07",
    note: "Last refund 400 days ago: eligible (outside the 12 months)",
    purchases: [
      { id: "E07-old", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 430, refundedDaysAgo: 400 },
      { id: "E07-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 4 },
    ],
  },
  {
    id: "E08",
    label: "Edge case E08",
    note: "Renewed 3 days ago (first bought long before): eligible, the renewal counts",
    purchases: [{ id: "E08-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 3 }],
  },
  {
    id: "E09",
    label: "Edge case E09",
    note: "Two failures at once: domain and 40 days old",
    purchases: [{ id: "E09-domain", product: "domain", name: "mycafe.net", billing: "yearly", daysAgo: 40 }],
  },
  // Extra accounts for the approval eval (data/eval/approvals.jsonl): 12 eligible, 8 not, overall.
  {
    id: "R01",
    label: "Eval account R01",
    note: "Monthly plan bought yesterday: eligible",
    purchases: [{ id: "R01-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 1 }],
  },
  {
    id: "R02",
    label: "Eval account R02",
    note: "Yearly plan bought 10 days ago: eligible",
    purchases: [{ id: "R02-plan", product: "premium_site_plan", name: "Business plan", billing: "yearly", daysAgo: 10 }],
  },
  {
    id: "R03",
    label: "Eval account R03",
    note: "Renewed 13 days ago: eligible",
    purchases: [{ id: "R03-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 13 }],
  },
  {
    id: "R04",
    label: "Eval account R04",
    note: "Refund 500 days ago, new plan 7 days ago: eligible",
    purchases: [
      { id: "R04-old", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 530, refundedDaysAgo: 500 },
      { id: "R04-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 7 },
    ],
  },
  {
    id: "R05",
    label: "Eval account R05",
    note: "Bought today: eligible",
    purchases: [{ id: "R05-plan", product: "premium_site_plan", name: "Premium plan", billing: "yearly", daysAgo: 0 }],
  },
  {
    id: "R06",
    label: "Eval account R06",
    note: "Monthly plan 12 days ago plus a domain: eligible",
    purchases: [
      { id: "R06-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 12 },
      { id: "R06-domain", product: "domain", name: "pottershed.com", billing: "yearly", daysAgo: 12 },
    ],
    domains: [{ name: "pottershed.com", status: "connected", sinceDaysAgo: 11 }],
  },
  {
    id: "N01",
    label: "Eval account N01",
    note: "Monthly plan 30 days ago: not eligible",
    purchases: [{ id: "N01-plan", product: "premium_site_plan", name: "Premium plan", billing: "monthly", daysAgo: 30 }],
  },
];

function isoDaysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}

function renewalAfter(purchasedAt: string, billing: "monthly" | "yearly"): string {
  const d = new Date(purchasedAt);
  if (billing === "monthly") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString();
}

function buildAccount(seed: AccountSeed, now: Date): Account {
  return {
    id: seed.id,
    label: seed.label,
    sample: seed.sample ?? false,
    purchases: seed.purchases.map((p) => {
      const purchasedAt = isoDaysAgo(now, p.daysAgo);
      return {
        id: p.id,
        product: p.product,
        name: p.name,
        billing: p.billing,
        purchasedAt,
        renewsOn: renewalAfter(purchasedAt, p.billing),
        refundedAt: p.refundedDaysAgo == null ? null : isoDaysAgo(now, p.refundedDaysAgo),
      };
    }),
    domains: (seed.domains ?? []).map((d) => ({ name: d.name, status: d.status, since: isoDaysAgo(now, d.sinceDaysAgo) })),
  };
}

/** One account, with dates worked out against `now`. Undefined when the id is unknown. */
export function getAccount(id: string, now: Date = new Date()): Account | undefined {
  const seed = ACCOUNT_SEEDS.find((s) => s.id === id);
  return seed ? buildAccount(seed, now) : undefined;
}

/** The account's newest site-plan purchase: the one a "refund my plan" request is about. */
export function latestPlanPurchase(account: Account): Purchase | undefined {
  return account.purchases
    .filter((p) => p.product === "premium_site_plan" && !p.refundedAt)
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];
}
