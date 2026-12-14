-- Fee assignments taken over from another system (Netxp member list): their own import run, so they can be rolled back.
alter table import_run drop constraint import_run_kind_check;
alter table import_run add constraint import_run_kind_check check (kind in ('members', 'datev', 'mandates', 'fees'));
alter table fee_assignment add column import_run_id uuid references import_run(id);
create index fee_assignment_import_run_idx on fee_assignment (import_run_id) where import_run_id is not null;
