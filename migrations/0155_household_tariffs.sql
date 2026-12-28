alter table fee_plan
  add column household_min_members integer check (household_min_members between 2 and 30);

alter table fee_assignment
  add column tariff_household_id uuid references household(id) deferrable initially deferred;

create index fee_assignment_tariff_household_idx
  on fee_assignment (tariff_household_id, valid_from) where tariff_household_id is not null;

-- The shared assignment table also receives rows from imports and bulk actions.
create function check_household_tariff_assignment() returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from fee_plan p where p.id = new.fee_plan_id
      and (p.household_min_members is null) <> (new.tariff_household_id is null)
  ) or (new.tariff_household_id is not null and not new.is_main) then
    raise exception 'Haushaltsbeiträge werden im Haushalt zugeordnet.'
      using errcode = '23514', constraint = 'fee_assignment_tariff_kind';
  end if;
  return new;
end;
$$;

create trigger fee_assignment_tariff_kind
  before insert or update of fee_plan_id, tariff_household_id, is_main on fee_assignment
  for each row execute function check_household_tariff_assignment();

-- Additional applicants are only needed while the organization decides the request.
-- Keep them outside the immutable application snapshot and remove them after processing.
alter table application add column household_request jsonb;
