-- Each administrative access belongs to exactly one organization.
alter table app_user
  add column notification_events text[] not null default '{}',
  add column notifications_paused boolean not null default false;

create table notification_queue (
  organization_id uuid not null references organization(id),
  user_id uuid not null references app_user(id) on delete cascade,
  event_id bigint not null references audit_event(id),
  created_at timestamptz not null default now(),
  due_at timestamptz not null default now(),
  attempts int not null default 0,
  claimed_at timestamptz,
  finished boolean not null default false,
  primary key (event_id, user_id)
);
create index notification_due on notification_queue (organization_id, due_at) where not finished;
create index notification_claims on notification_queue (organization_id, claimed_at);
