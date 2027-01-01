-- ovctl restore-club puts back one club from a backup of the whole installation; the operator's log records it.
alter table operator_event drop constraint operator_event_action_check;
alter table operator_event add constraint operator_event_action_check check (action in ('tenant.exported', 'tenant.purged', 'tenant.restored'));
