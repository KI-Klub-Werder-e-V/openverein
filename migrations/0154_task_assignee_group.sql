-- A task can go to a group instead of one person. Responsible are the accesses whose e-mail address is the one of a
-- current member of the group; that is worked out when reading, so a change in the group is seen at once.
alter table task add column assignee_group_id uuid references club_group(id) on delete set null;
alter table task add constraint task_one_assignee check (assignee_user_id is null or assignee_group_id is null);
create index task_assignee_group_idx on task (assignee_group_id) where assignee_group_id is not null and done_at is null;
