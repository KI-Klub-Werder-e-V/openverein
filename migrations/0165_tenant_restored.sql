-- ovctl restore-club puts back one club from a backup of the whole installation; the operator's log records it.
-- The check is widened, not replaced: the hosted edition adds actions of its own to the same constraint.
do $$
declare def text;
begin
  select substring(pg_get_constraintdef(oid) from 'CHECK \((.*)\)$') into strict def from pg_constraint where conname = 'operator_event_action_check';
  alter table operator_event drop constraint operator_event_action_check;
  execute format('alter table operator_event add constraint operator_event_action_check check (%s or action = ''tenant.restored'')', def);
end $$;
