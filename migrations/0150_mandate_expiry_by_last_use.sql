-- Mandates expired by the 36-month rule counted from the signature date, not from the last debit (issue #229).
-- Restore those that are within 36 months of their real last use. Only mandates the nightly job expired
-- (it logs `mandate.expired` as the system) are touched; revoked, final and one-off mandates stay as they are.
with restored as (
  update sepa_mandate m set status = 'active', updated_at = now()
  where m.status = 'expired' and m.type = 'recurrent'
    and exists (select 1 from audit_event a where a.entity_type = 'sepa_mandate' and a.entity_id = m.id::text and a.action = 'mandate.expired')
    and coalesce(m.last_collected_on, case when m.first_collected then m.created_at::date else m.signed_on end) >= (now()::date - interval '36 months')
  returning m.id, m.organization_id
)
insert into audit_event (organization_id, actor_user_id, actor_label, action, entity_type, entity_id, diff)
select organization_id, null, 'System', 'mandate.reactivated', 'sepa_mandate', id::text, null from restored;
