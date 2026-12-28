import { sql } from 'kysely';

/**
 * Shared SQL for "does a membership fee actually fall due" — the same rule the fee engine applies per member
 * (src/server/fees/engine.ts): the effective amount is the assignment's override, else the age bracket matching
 * the member's age today, else the plan version's base amount, less a reduction running today. The engine takes
 * age and price at the start of each billing period; these fragments take them today. Household discounts, which
 * only apply on the invoice, are not considered. The fragments correlate on `member.id` and `person.birth_date`,
 * so any query using them MUST have `member` joined to `person`.
 */

/** Lateral join `v`: the fee plan version in force today for the assignment `fa`. */
export const currentVersion = (today: string) => sql`cross join lateral (
  select pv.amount_cents, pv.age_brackets, pv.interval_months
  from fee_plan_version pv
  where pv.fee_plan_id = fa.fee_plan_id and pv.valid_from <= ${today}::date
  order by pv.valid_from desc limit 1
) v`;

/** Lateral join `red`: the reduction running today on the assignment `fa`, if any. */
export const currentReduction = (today: string) => sql`left join lateral (
  select r.reduction_cents, r.reduction_percent
  from fee_adjustment r
  where r.assignment_id = fa.id and r.kind = 'reduction' and ${today}::date between r.starts_on and r.ends_on
  order by r.starts_on desc limit 1
) red on true`;

/** Effective per-period amount (cents) for the assignment `fa` with its current version `v`: override → age bracket → base. */
export const effectiveCents = (today: string) => sql<number>`coalesce(
  fa.override_cents,
  (select (b->>'amountCents')::int from jsonb_array_elements(v.age_brackets) b
    where person.birth_date is not null
      and ((extract(year from ${today}::date) - extract(year from person.birth_date))
           - case when to_char(${today}::date, 'MM-DD') >= to_char(person.birth_date, 'MM-DD') then 0 else 1 end)
          <= (b->>'upToAge')::int
    order by (b->>'upToAge')::int asc limit 1),
  v.amount_cents
)`;

/** `effectiveCents` after the reduction running today. Needs the `red` join from `currentReduction`. */
export const reducedCents = (today: string) => sql<number>`case
  when red.reduction_percent is not null then round(${effectiveCents(today)} * (100 - red.reduction_percent) / 100.0)
  when red.reduction_cents is not null then greatest(0, ${effectiveCents(today)} - red.reduction_cents)
  else ${effectiveCents(today)}
end`;

/**
 * Predicate: a fee falls due for the member today — some current assignment (main or add-on) of a recurring plan,
 * not paused today, whose amount after a running reduction is > 0. A one-off plan, or no price version today → no fee.
 */
export const feeDueToday = (today: string) => sql<boolean>`exists (
  select 1 from fee_assignment fa ${currentVersion(today)} ${currentReduction(today)}
  where fa.member_id = member.id and v.interval_months is not null
    and member.status not in ('applicant', 'rejected') and (member.exit_date is null or member.exit_date >= ${today}::date)
    and greatest(coalesce(fa.first_period_start, fa.valid_from), fa.valid_from) <= ${today}::date
    and (fa.valid_to is null or fa.valid_to >= ${today}::date)
    and not exists (
      select 1 from fee_adjustment pa
      where pa.assignment_id = fa.id and pa.kind = 'pause' and ${today}::date between pa.starts_on and pa.ends_on
    )
    and ${reducedCents(today)} > 0
)`;
