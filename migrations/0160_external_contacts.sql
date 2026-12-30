-- Only explicitly imported or created contacts belong to the directory.
alter table person add column contact_details jsonb;
update person set contact_details = '{}'
where status = 'active' and contact_type <> 'member' and import_run_id is not null and anonymised_at is null
  and not exists (select 1 from member where member.person_id = person.id);
