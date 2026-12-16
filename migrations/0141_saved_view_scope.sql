alter table saved_view add column scope text not null default 'members'
  check (scope in ('members', 'honours'));
