import { z } from 'zod';

/** Membership figures for the overview: current snapshot, 24-month trend, age/gender/division structure. */
export const dashboardMembership = z.object({
  asOf: z.string(),
  months: z.number().int(),
  snapshot: z.object({ active: z.number(), future: z.number(), applicants: z.number(), resigned: z.number() }),
  /** One point per month, oldest first; `active` is the member count at month end. */
  trend: z.array(z.object({ month: z.string(), joined: z.number(), left: z.number(), active: z.number() })),
  /** Age brackets among today's active members; null if the viewer may not see birth dates. */
  age: z.object({ groups: z.array(z.object({ label: z.string(), count: z.number() })), averageYears: z.number().nullable(), noBirthDate: z.number() }).nullable(),
  /** Gender split among today's active members; null if the viewer may not see gender. */
  genders: z.object({ female: z.number(), male: z.number(), diverse: z.number(), unknown: z.number() }).nullable(),
  /** Active members per division (current membership); members in no division are summed under `none`. */
  divisions: z.array(z.object({ groupId: z.string().nullable(), name: z.string(), count: z.number() })),
});
export type DashboardMembership = z.infer<typeof dashboardMembership>;

/** Finance figures; only reachable with fees:read. Sub-parts that need another right are null without it. */
export const dashboardFinance = z.object({
  asOf: z.string(),
  /** Annualised fee target: sum of effective per-period amounts of current main assignments, scaled to a year. */
  feeTargetCentsPerYear: z.number(),
  /** Active members by fee liability (a fee actually falls due today vs. not). */
  liability: z.object({ liable: z.number(), free: z.number() }),
  /** Active members by payment method. */
  paymentMix: z.array(z.object({ method: z.string(), count: z.number() })),
  /** Open receivables (open or partly paid invoices); null without invoices:read. */
  receivables: z.object({ openCents: z.number(), members: z.number() }).nullable(),
  /** Donations booked in the current calendar year: that is the span a collective receipt covers. Null without donations:read. */
  donations: z.object({ year: z.number(), totalCents: z.number(), donors: z.number() }).nullable(),
  /** Quick income/expense/result for the current year (net of income/expense accounts); null without club-wide ledger:read. */
  euer: z.object({ period: z.string(), incomeCents: z.number(), expenseCents: z.number(), resultCents: z.number() }).nullable(),
});
export type DashboardFinance = z.infer<typeof dashboardFinance>;

/** Actionable "take care of this" tiles; each carries a target link. Only tiles the viewer may see and with count > 0 are returned. */
export const dashboardTodos = z.array(z.object({ key: z.string(), label: z.string(), count: z.number(), href: z.string() }));
export type DashboardTodos = z.infer<typeof dashboardTodos>;
