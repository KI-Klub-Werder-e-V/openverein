-- Mandates expired by the 36-month rule counted from the signature date, not from the last debit (issue #229).
-- Restore those that are within 36 months of their real last use. Only mandates the nightly job expired
-- (it logs `mandate.expired` as the system) are touched; revoked, final and one-off mandates stay as they are.
--
-- At most one mandate per person, because `sepa_mandate_one_active` allows only one active mandate and a club
-- that imported its members twice has several expired ones per person (issue #242). Restoring all of them
-- aborted the whole update, and since a failed migration is never recorded it aborted every later one too.
-- The one last used wins; the others stay expired and the audit entry says a choice was made, so the treasury
-- can find them. A person who already has an active mandate keeps it and gets nothing restored.
with candidates as (
  select m.id, m.organization_id,
    row_number() over (
      partition by m.person_id
      order by coalesce(m.last_collected_on, case when m.first_collected then m.created_at::date else m.signed_on end) desc,
               m.signed_on desc, m.created_at desc, m.id desc
    ) as rank,
    count(*) over (partition by m.person_id) as siblings
  from sepa_mandate m
  where m.status = 'expired' and m.type = 'recurrent'
    and exists (select 1 from audit_event a where a.entity_type = 'sepa_mandate' and a.entity_id = m.id::text and a.action = 'mandate.expired')
    and coalesce(m.last_collected_on, case when m.first_collected then m.created_at::date else m.signed_on end) >= (now()::date - interval '36 months')
    and not exists (select 1 from sepa_mandate active where active.person_id = m.person_id and active.status = 'active')
),
restored as (
  update sepa_mandate m set status = 'active', updated_at = now()
  from candidates c where c.id = m.id and c.rank = 1
  returning m.id, m.organization_id, c.siblings
)
insert into audit_event (organization_id, actor_user_id, actor_label, action, entity_type, entity_id, diff)
select organization_id, null, 'System', 'mandate.reactivated', 'sepa_mandate', id::text,
  case when siblings > 1 then jsonb_build_object('note', format('%s reaktivierbare Mandate dieser Person, das zuletzt benutzte wurde gewählt', siblings)) end
from restored;
