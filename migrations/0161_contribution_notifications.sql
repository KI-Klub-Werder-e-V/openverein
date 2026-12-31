alter table organization add column fee_documents jsonb not null
  default '{"transfer":"invoice","cash":"invoice","direct_debit":"invoice","none":"invoice"}';

-- Historical name retained for all existing allocation, ledger and collection FKs.
-- number is a payment reference for non-invoice receivables.
alter table invoice add column document_type text not null default 'invoice'
  check (document_type in ('invoice','notice','sepa','none')),
  add constraint contribution_document check (
    document_type = 'invoice' or (fee_run_id is not null and kind in ('membership','cancellation')
      and (document_type <> 'none' or pdf is null)));
create function ov_document_type_guard() returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' and new.document_type <> old.document_type then
    raise exception 'immutable document type';
  end if;
  return new;
end $$;
create trigger document_type_guard before update of document_type on invoice
  for each row execute function ov_document_type_guard();

alter table sepa_prenotification add column sent_on date,
  add column creditor_id text, add column mandate_id uuid references sepa_mandate(id);
