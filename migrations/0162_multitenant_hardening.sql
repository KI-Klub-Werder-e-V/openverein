-- Multi-tenant hardening:
--   1. Per-organization data encryption key (wrapped with master KEK derived from DATA_KEY).
--   2. Dedicated unprivileged roles `openverein_app` (tenant-scoped via RLS) and `openverein_operator` (purge/audit).
--   3. Row-Level Security (ENABLE ROW LEVEL SECURITY) on organization, every table with organization_id (except operator_event),
--      and every child table scoped through its parent.
--   4. Non-superuser tenant purge via SECURITY DEFINER `ov_purge_tenant(uuid)` with transaction-scoped `ov_active_purge`
--      so immutable GoBD/audit triggers only open for DELETE of that single club inside the purge transaction.

-- 1. Per-org wrapped DEK (Envelope Encryption).
alter table organization add column if not exists data_key_encrypted text;

-- 2. Dedicated roles (best-effort so migrations also succeed on managed DBs without CREATEROLE).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'openverein_app') then
    create role openverein_app nologin nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
exception when insufficient_privilege then
  raise notice 'skipping role creation for openverein_app (insufficient privilege)';
end $$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'openverein_operator') then
    create role openverein_operator nologin nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
exception when insufficient_privilege then
  raise notice 'skipping role creation for openverein_operator (insufficient privilege)';
end $$;

do $$
declare
  v_is_super boolean;
begin
  if exists (select 1 from pg_roles where rolname = 'openverein_app') then
    execute 'grant usage on schema public to openverein_app';
    execute 'grant select, insert, update, delete on all tables in schema public to openverein_app';
    execute 'grant usage, select on all sequences in schema public to openverein_app';
    execute 'grant execute on all functions in schema public to openverein_app';
    execute 'alter default privileges in schema public grant select, insert, update, delete on tables to openverein_app';
    execute 'alter default privileges in schema public grant usage, select on sequences to openverein_app';
    execute 'alter default privileges in schema public grant execute on functions to openverein_app';
    execute 'revoke all on table operator_event, instance_setting from openverein_app';
    execute 'revoke insert, update, delete, truncate on table schema_migration from openverein_app';

    select rolsuper into v_is_super from pg_roles where rolname = current_user;
    if not coalesce(v_is_super, false) and current_user <> 'openverein_app' then
      begin
        execute format('grant openverein_app to %I', current_user);
      exception when insufficient_privilege then
        raise notice 'could not grant openverein_app to %', current_user;
      end;
    end if;
  end if;
end $$;

-- 3. RLS helper and policies.
create or replace function ov_current_org_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.current_org_id', true), '')::uuid
$$;

do $$
declare
  r record;
begin
  if not exists (select 1 from pg_roles where rolname = 'openverein_app') then
    return;
  end if;

  -- organization (keyed by id)
  execute 'alter table public.organization enable row level security';
  execute 'drop policy if exists tenant_isolation on public.organization';
  execute 'create policy tenant_isolation on public.organization for all to openverein_app using (id = ov_current_org_id()) with check (id = ov_current_org_id())';

  -- Every base table in public with organization_id (except operator_event)
  for r in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public'
      and t.table_type = 'BASE TABLE'
      and c.column_name = 'organization_id'
      and c.table_name <> 'operator_event'
    order by c.table_name
  loop
    execute format('alter table public.%I enable row level security', r.table_name);
    execute format('drop policy if exists tenant_isolation on public.%I', r.table_name);
    execute format(
      'create policy tenant_isolation on public.%I for all to openverein_app using (organization_id = ov_current_org_id()) with check (organization_id = ov_current_org_id())',
      r.table_name
    );
  end loop;

  -- 13 child tables without organization_id, scoped through their parent
  for r in
    select * from (values
      ('receipt_line', 'exists (select 1 from public.receipt p where p.id = receipt_line.receipt_id and p.organization_id = ov_current_org_id())'),
      ('donation_receipt_item', 'exists (select 1 from public.donation_receipt p where p.id = donation_receipt_item.receipt_id and p.organization_id = ov_current_org_id())'),
      ('datev_export_entry', 'exists (select 1 from public.datev_export p where p.id = datev_export_entry.export_id and p.organization_id = ov_current_org_id())'),
      ('household_rule', 'exists (select 1 from public.household p where p.id = household_rule.household_id and p.organization_id = ov_current_org_id())'),
      ('assembly_item', 'exists (select 1 from public.assembly p where p.id = assembly_item.assembly_id and p.organization_id = ov_current_org_id())'),
      ('assembly_attendance', 'exists (select 1 from public.assembly p where p.id = assembly_attendance.assembly_id and p.organization_id = ov_current_org_id())'),
      ('poll_vote', 'exists (select 1 from public.poll p where p.id = poll_vote.poll_id and p.organization_id = ov_current_org_id())'),
      ('agent_call', 'exists (select 1 from public.personal_token p where p.id = agent_call.token_id and p.organization_id = ov_current_org_id())'),
      ('member_profile_link', 'exists (select 1 from public.member_profile p where p.id = member_profile_link.profile_id and p.organization_id = ov_current_org_id())'),
      ('session', 'exists (select 1 from public.app_user u where u.id = session.user_id and u.organization_id = ov_current_org_id())'),
      ('totp_recovery_code', 'exists (select 1 from public.app_user u where u.id = totp_recovery_code.user_id and u.organization_id = ov_current_org_id())'),
      ('webauthn_credential', 'exists (select 1 from public.app_user u where u.id = webauthn_credential.user_id and u.organization_id = ov_current_org_id())'),
      ('webauthn_challenge', 'webauthn_challenge.user_id is null or exists (select 1 from public.app_user u where u.id = webauthn_challenge.user_id and u.organization_id = ov_current_org_id())')
    ) as t(tbl, expr)
  loop
    execute format('alter table public.%I enable row level security', r.tbl);
    execute format('drop policy if exists tenant_isolation on public.%I', r.tbl);
    execute format(
      'create policy tenant_isolation on public.%I for all to openverein_app using (%s) with check (%s)',
      r.tbl, r.expr, r.expr
    );
  end loop;
end $$;

-- 4. Non-superuser tenant purge state table & helper.
create table if not exists public.ov_active_purge (
  organization_id uuid primary key,
  txid xid8 not null default pg_current_xact_id()
);
revoke all on table public.ov_active_purge from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'openverein_app') then
    execute 'revoke all on table public.ov_active_purge from openverein_app';
  end if;
end $$;

create or replace function public.ov_is_purging_org(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_org_id is not null and exists (
    select 1 from public.ov_active_purge
    where organization_id = p_org_id and txid = pg_current_xact_id()
  )
$$;

-- Update DELETE-blocking guard triggers to allow DELETE strictly for an org actively being purged in this tx.
-- operator_event is never allowed to be deleted, not even during a purge.

create or replace function public.allowance_payment_guard()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' then
    if public.ov_is_purging_org(old.organization_id) then return old; end if;
    raise exception 'allowance payments are voided, not deleted' using errcode = 'check_violation', constraint = 'allowance_payment_kept';
  end if;
  -- Only voiding (once) changes a payment.
  if old.voided_at is not null or (to_jsonb(new) - 'voided_at' - 'voided_by' - 'void_reason') <> (to_jsonb(old) - 'voided_at' - 'voided_by' - 'void_reason') then
    raise exception 'allowance payment is fixed' using errcode = 'check_violation', constraint = 'allowance_payment_kept';
  end if;
  return new;
end $function$;

create or replace function public.assembly_closed_guard()
returns trigger
language plpgsql
as $function$
declare
  closed timestamptz;
  v_org uuid;
begin
  if tg_op = 'DELETE' then
    select a.organization_id into v_org from public.assembly a where a.id = old.assembly_id;
    if public.ov_is_purging_org(v_org) then return old; end if;
  end if;
  select a.closed_at into closed from assembly a where a.id = coalesce(new.assembly_id, old.assembly_id) for share;
  if closed is not null then raise exception 'assembly is closed' using errcode = 'check_violation', constraint = 'assembly_closed'; end if;
  return coalesce(new, old);
end $function$;

create or replace function public.assembly_row_closed_guard()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then return old; end if;
  if old.closed_at is not null then raise exception 'assembly is closed' using errcode = 'check_violation', constraint = 'assembly_closed'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $function$;

create or replace function public.audit_event_guard()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then
    return old;
  end if;
  if tg_op = 'UPDATE' and current_setting('ov.scrub', true) = 'on' and new.diff is null
     and (to_jsonb(new) - 'diff') = (to_jsonb(old) - 'diff') then
    return new;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end $function$;

create or replace function public.donation_frozen()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' then
    if public.ov_is_purging_org(old.organization_id) then return old; end if;
    raise exception 'donations are voided, not deleted' using errcode = 'check_violation', constraint = 'donation_kept';
  end if;
  if new.note is null and to_jsonb(new) - 'note' = to_jsonb(old) - 'note' then
    return new;
  end if;
  if exists (select 1 from donation_receipt_item where donation_id = old.id and live) then
    raise exception 'donation is on a receipt' using errcode = 'check_violation', constraint = 'donation_on_receipt';
  end if;
  return new;
end $function$;

create or replace function public.donation_receipt_frozen()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then
    return old;
  end if;
  if tg_op = 'DELETE' or old.status = 'cancelled'
     or (new.status = 'issued' and (new.cancel_reason is not null or new.cancelled_at is not null))
     or (to_jsonb(new) - array['status', 'cancel_reason', 'cancelled_at']) is distinct from (to_jsonb(old) - array['status', 'cancel_reason', 'cancelled_at']) then
    raise exception 'donation receipts are immutable; cancel and reissue' using errcode = 'check_violation', constraint = 'donation_receipt_frozen';
  end if;
  return new;
end $function$;

create or replace function public.donation_receipt_item_guard()
returns trigger
language plpgsql
as $function$
declare
  v_org uuid;
begin
  if tg_op = 'DELETE' then
    select r.organization_id into v_org from public.donation_receipt r where r.id = old.receipt_id;
    if public.ov_is_purging_org(v_org) then return old; end if;
  end if;
  if tg_op = 'DELETE' or (old.live and not new.live and not exists (select 1 from donation_receipt where id = old.receipt_id and status = 'cancelled'))
     or (not old.live and new.live) or new.receipt_id <> old.receipt_id or new.donation_id <> old.donation_id then
    raise exception 'receipt items follow their receipt' using errcode = 'check_violation', constraint = 'donation_receipt_frozen';
  end if;
  return new;
end $function$;

create or replace function public.journal_append_only()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then
    return old;
  end if;
  raise exception 'journal entries are append-only; correct them with a reversal' using errcode = 'check_violation';
end $function$;

create or replace function public.ov_invoice_guard()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' then
    if public.ov_is_purging_org(old.organization_id) then return old; end if;
    if old.status <> 'draft' then raise exception 'issued invoice % cannot be deleted', old.number using errcode = 'P0001'; end if;
    return old;
  end if;
  if old.status <> 'draft' then
    if (new.number, new.kind, new.recipient_person_id, new.member_id, new.recipient, new.issue_date, new.due_date, new.total_cents, new.cover_text, new.closing_text, new.cancels_invoice_id, new.fee_run_id)
       is distinct from
       (old.number, old.kind, old.recipient_person_id, old.member_id, old.recipient, old.issue_date, old.due_date, old.total_cents, old.cover_text, old.closing_text, old.cancels_invoice_id, old.fee_run_id) then
      raise exception 'issued invoice % is immutable; use a cancellation document', old.number using errcode = 'P0001';
    end if;
    if (new.organization_id, new.created_by, new.issued_at) is distinct from (old.organization_id, old.created_by, old.issued_at) then
      raise exception 'issued invoice % is immutable', old.number using errcode = 'P0001';
    end if;
    if (old.pdf is not null and new.pdf is distinct from old.pdf) or (old.pdf_sha256 is not null and new.pdf_sha256 is distinct from old.pdf_sha256) then
      raise exception 'stored PDF of invoice % cannot change', old.number using errcode = 'P0001';
    end if;
  end if;
  return new;
end $function$;

create or replace function public.ov_invoice_line_guard()
returns trigger
language plpgsql
as $function$
declare s text;
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then
    return old;
  end if;
  -- Both the old and the new invoice must be drafts (a line cannot be moved off an issued invoice).
  -- s is null while a draft invoice is being deleted (cascade); that is allowed.
  if tg_op <> 'INSERT' then
    select status into s from invoice where id = old.invoice_id;
    if s is not null and s <> 'draft' then raise exception 'lines of an issued invoice cannot change' using errcode = 'P0001'; end if;
  end if;
  if tg_op <> 'DELETE' then
    select status into s from invoice where id = new.invoice_id;
    if s is not null and s <> 'draft' then raise exception 'lines of an issued invoice cannot change' using errcode = 'P0001'; end if;
  end if;
  return coalesce(new, old);
end $function$;

create or replace function public.ov_offer_guard()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' then
    if public.ov_is_purging_org(old.organization_id) then return old; end if;
    if old.status <> 'draft' then raise exception 'issued offer % cannot be deleted', old.number using errcode = 'P0001'; end if;
    return old;
  end if;
  if old.status <> 'draft' and (new.number, new.member_id, new.person_id, new.issue_date, new.valid_until, new.recipient, new.cover_text, new.closing_text, new.total_cents)
     is distinct from (old.number, old.member_id, old.person_id, old.issue_date, old.valid_until, old.recipient, old.cover_text, old.closing_text, old.total_cents) then
    raise exception 'issued offer % is immutable', old.number using errcode = 'P0001';
  end if;
  if old.pdf is not null and new.pdf is distinct from old.pdf then raise exception 'stored PDF of offer % cannot change', old.number using errcode = 'P0001'; end if;
  return new;
end $function$;

create or replace function public.ov_offer_line_guard()
returns trigger
language plpgsql
as $function$
declare s text;
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then
    return old;
  end if;
  select status into s from offer where id = coalesce(new.offer_id, old.offer_id);
  if s is not null and s <> 'draft' then raise exception 'lines of an issued offer cannot change' using errcode = 'P0001'; end if;
  return coalesce(new, old);
end $function$;

create or replace function public.ov_reject_change()
returns trigger
language plpgsql
as $function$
declare
  v_org uuid;
begin
  if tg_op = 'DELETE' and tg_table_name <> 'operator_event' then
    if tg_table_name = 'datev_export_entry' then
      select e.organization_id into v_org from public.datev_export e where e.id = old.export_id;
    else
      v_org := (to_jsonb(old) ->> 'organization_id')::uuid;
    end if;
    if public.ov_is_purging_org(v_org) then
      return old;
    end if;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end $function$;

create or replace function public.ov_role_builtin_immutable()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'DELETE' and public.ov_is_purging_org(old.organization_id) then
    return old;
  end if;
  if old.builtin_key is not null then
    raise exception 'built-in role % cannot be changed', old.name using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $function$;

create or replace function public.receipt_guard()
returns trigger
language plpgsql
as $function$
declare
  s text;
  v_org uuid;
begin
  if tg_table_name = 'receipt' then
    if tg_op = 'DELETE' then
      if public.ov_is_purging_org(old.organization_id) then return old; end if;
      raise exception 'receipts are voided, not deleted' using errcode = 'check_violation', constraint = 'receipt_frozen';
    end if;
    if old.status = 'paid' and new.status = 'open'
       and (new.total_cents, new.supplier, new.number, new.receipt_date, new.file_id, new.self_reason) is not distinct from (old.total_cents, old.supplier, old.number, old.receipt_date, old.file_id, old.self_reason)
       and new.paid_on is null and new.money_account_id is null and new.journal_entry_id is null
       and exists (select 1 from journal_entry where reverses_id = old.journal_entry_id) then
      return new;
    end if;
    -- Only paid -> void is allowed after payment, and the posting columns never change again.
    if old.status <> 'open' and (
         (new.total_cents, new.supplier, new.number, new.receipt_date, new.file_id, new.self_reason, new.paid_on, new.money_account_id, new.journal_entry_id)
           is distinct from (old.total_cents, old.supplier, old.number, old.receipt_date, old.file_id, old.self_reason, old.paid_on, old.money_account_id, old.journal_entry_id)
         or old.status = 'void' or (old.status = 'paid' and new.status not in ('paid', 'void'))) then
      raise exception 'receipt is posted' using errcode = 'check_violation', constraint = 'receipt_frozen';
    end if;
    return new;
  end if;
  -- Lines: both the old and the new receipt must still be open (or purged).
  if tg_op = 'DELETE' then
    select r.organization_id into v_org from public.receipt r where r.id = old.receipt_id;
    if public.ov_is_purging_org(v_org) then return old; end if;
  end if;
  if tg_op <> 'INSERT' then
    select status into s from receipt where id = old.receipt_id;
    if s is not null and s <> 'open' then raise exception 'receipt is posted' using errcode = 'check_violation', constraint = 'receipt_frozen'; end if;
  end if;
  if tg_op <> 'DELETE' then
    select status into s from receipt where id = new.receipt_id;
    if s is not null and s <> 'open' then raise exception 'receipt is posted' using errcode = 'check_violation', constraint = 'receipt_frozen'; end if;
  end if;
  return coalesce(new, old);
end $function$;

-- 5. SECURITY DEFINER tenant purge (no superuser, no session_replication_role = replica).
create or replace function public.ov_purge_tenant(p_org_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_counts jsonb := '{}'::jsonb;
  v_ordered text[] := array[]::text[];
  v_remaining text[];
  v_picked text;
  v_idx int;
  v_tbl text;
  v_has_org boolean;
  v_sql text;
  v_n bigint;
  v_con text;
  v_schema text;
  v_ftable text;
begin
  -- Mark this org as purging only for the current transaction.
  insert into public.ov_active_purge (organization_id, txid)
  values (p_org_id, pg_current_xact_id())
  on conflict (organization_id) do update set txid = excluded.txid;

  -- Break the single multi-table FK cycle (organization -> file / app_user).
  update public.organization
  set logo_file_id = null, signature_file_id = null, fee_schedule_user_id = null
  where id = p_org_id;

  -- Collect all tenant-owned base tables in public.
  select coalesce(array_agg(t.table_name order by t.table_name), array[]::text[])
  into v_remaining
  from information_schema.tables t
  where t.table_schema = 'public'
    and t.table_type = 'BASE TABLE'
    and t.table_name not in ('operator_event', 'schema_migration', 'instance_setting', 'portal_verify_failure', 'ov_active_purge');

  -- Topological order (child before parent) via Kahn's algorithm on distinct-table FKs within v_remaining.
  -- Edges caused by organization.{logo_file_id,signature_file_id,fee_schedule_user_id} are already nulled above.
  while coalesce(array_length(v_remaining, 1), 0) > 0 loop
    select tbl into v_picked
    from unnest(v_remaining) as tbl
    where not exists (
      select 1
      from pg_constraint con
      join pg_class ch on ch.oid = con.conrelid
      join pg_namespace cn on cn.oid = ch.relnamespace
      join pg_class pa on pa.oid = con.confrelid
      join pg_namespace pn on pn.oid = pa.relnamespace
      where con.contype = 'f'
        and cn.nspname = 'public'
        and pn.nspname = 'public'
        and pa.relname = tbl
        and ch.relname <> tbl
        and ch.relname = any(v_remaining)
        and not (pa.relname in ('file', 'app_user') and ch.relname = 'organization')
    )
    order by tbl
    limit 1;

    if v_picked is null then
      raise exception 'ov_purge_tenant: unresolved FK cycle among tables %', v_remaining;
    end if;

    v_ordered := array_append(v_ordered, v_picked);
    v_remaining := array_remove(v_remaining, v_picked);
  end loop;

  -- Delete rows in dependency order; PostgreSQL checks ALL foreign keys (including cross-org & external schemas).
  foreach v_tbl in array v_ordered loop
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = v_tbl and column_name = 'organization_id'
    ) into v_has_org;

    if v_has_org then
      v_sql := format('delete from public.%I where organization_id = $1', v_tbl);
    elsif v_tbl = 'organization' then
      v_sql := 'delete from public.organization where id = $1';
    elsif v_tbl in ('session', 'totp_recovery_code', 'webauthn_credential', 'webauthn_challenge') then
      v_sql := format('delete from public.%I where user_id in (select id from public.app_user where organization_id = $1)', v_tbl);
    elsif v_tbl = 'receipt_line' then
      v_sql := 'delete from public.receipt_line where receipt_id in (select id from public.receipt where organization_id = $1)';
    elsif v_tbl = 'donation_receipt_item' then
      v_sql := 'delete from public.donation_receipt_item where receipt_id in (select id from public.donation_receipt where organization_id = $1)';
    elsif v_tbl = 'datev_export_entry' then
      v_sql := 'delete from public.datev_export_entry where export_id in (select id from public.datev_export where organization_id = $1)';
    elsif v_tbl = 'household_rule' then
      v_sql := 'delete from public.household_rule where household_id in (select id from public.household where organization_id = $1)';
    elsif v_tbl = 'assembly_item' then
      v_sql := 'delete from public.assembly_item where assembly_id in (select id from public.assembly where organization_id = $1)';
    elsif v_tbl = 'assembly_attendance' then
      v_sql := 'delete from public.assembly_attendance where assembly_id in (select id from public.assembly where organization_id = $1)';
    elsif v_tbl = 'poll_vote' then
      v_sql := 'delete from public.poll_vote where poll_id in (select id from public.poll where organization_id = $1)';
    elsif v_tbl = 'agent_call' then
      v_sql := 'delete from public.agent_call where token_id in (select id from public.personal_token where organization_id = $1)';
    elsif v_tbl = 'member_profile_link' then
      v_sql := 'delete from public.member_profile_link where profile_id in (select id from public.member_profile where organization_id = $1)';
    else
      raise exception 'ov_purge_tenant: unhandled table %', v_tbl;
    end if;

    execute v_sql using p_org_id;
    get diagnostics v_n = row_count;
    if v_n > 0 then
      v_counts := v_counts || jsonb_build_object(v_tbl, v_n);
    end if;
  end loop;

  delete from public.ov_active_purge where organization_id = p_org_id;
  return v_counts;
exception
  when foreign_key_violation then
    get stacked diagnostics
      v_con = constraint_name,
      v_schema = schema_name,
      v_ftable = table_name;
    raise exception 'purge-dangling:%.%:%', v_schema, v_ftable, v_con
      using errcode = '23503', constraint = v_con, schema = v_schema, table = v_ftable;
end $function$;

revoke all on function public.ov_purge_tenant(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'openverein_app') then
    execute 'revoke all on function public.ov_purge_tenant(uuid) from openverein_app';
  end if;
  if exists (select 1 from pg_roles where rolname = 'openverein_operator') then
    execute 'grant execute on function public.ov_purge_tenant(uuid) to openverein_operator';
    execute 'grant usage on schema public to openverein_operator';
    execute 'grant select, insert on table public.operator_event to openverein_operator';
    execute 'grant select, update on table public.organization to openverein_operator';
    execute 'drop policy if exists operator_read on public.organization';
    execute 'create policy operator_read on public.organization for select to openverein_operator using (true)';
    execute 'drop policy if exists operator_update on public.organization';
    execute 'create policy operator_update on public.organization for update to openverein_operator using (true) with check (true)';
  end if;
end $$;
