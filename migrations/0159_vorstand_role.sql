-- Built-in role "Vorstand" (#233): every club gets it next to the other built-in roles, whether or not it has a group
-- "Vorstand". It reads and writes what the board works with (members, fees, invoices, ledger, minutes, calendar) and
-- cannot change settings, access, API keys, the audit log, bank or SEPA data or police check records. IBAN and internal
-- notes are hidden. It is granted by an admin only; it is not added automatically.
-- If a club already has an own role called "Vorstand", no built-in role is created: the existing one stays as it is.
create or replace function ov_seed_builtin_roles(org uuid) returns void language sql as $$
  insert into role (organization_id, builtin_key, name, permissions, restricted_fields) values
  (org, 'admin', 'Admin',
    '{"members":"write","groups":"write","fees":"write","invoices":"write","sepa":"write","banking":"write","ledger":"write","donations":"write","communication":"write","documents":"write","events":"write","settings":"write","audit":"read","imports":"write","api":"write","proofs":"write"}', '{}'),
  (org, 'treasurer', 'Kassenwart',
    '{"members":"read","groups":"read","fees":"write","invoices":"write","sepa":"write","banking":"write","ledger":"write","donations":"write","communication":"write","documents":"read","events":"read","settings":"read","audit":"read","imports":"write","api":"none"}', '{}'),
  (org, 'division_lead', 'Abteilungsleitung',
    '{"members":"write","groups":"read","fees":"read","invoices":"read","sepa":"none","banking":"none","ledger":"none","donations":"none","communication":"write","documents":"read","events":"write","settings":"none","audit":"none","imports":"none","api":"none"}', '{iban}'),
  (org, 'trainer', 'Trainer:in',
    '{"members":"read","groups":"read","fees":"none","invoices":"none","sepa":"none","banking":"none","ledger":"none","donations":"none","communication":"write","documents":"read","events":"write","settings":"none","audit":"none","imports":"none","api":"none"}', '{iban,note}'),
  (org, 'tax_adviser', 'Steuerberatung',
    '{"members":"read","groups":"none","fees":"read","invoices":"read","sepa":"read","banking":"read","ledger":"read","donations":"read","communication":"none","documents":"none","events":"none","settings":"none","audit":"none","imports":"read","api":"none"}', '{iban,note,birth_date,email,phone,gender}'),
  (org, 'cash_auditor', 'Kassenprüfung',
    '{"members":"read","groups":"read","fees":"read","invoices":"read","sepa":"read","banking":"read","ledger":"read","donations":"read","communication":"none","documents":"read","events":"none","settings":"none","audit":"read","imports":"read","api":"none"}', '{note}')
  on conflict (organization_id, builtin_key) do nothing;
  insert into role (organization_id, builtin_key, name, permissions, restricted_fields)
  select org, 'board', 'Vorstand',
    '{"members":"write","groups":"read","fees":"read","invoices":"read","sepa":"none","banking":"none","ledger":"read","donations":"read","communication":"write","documents":"write","events":"write","settings":"none","audit":"none","imports":"none","api":"none","proofs":"none"}', '{iban,note}'
  where not exists (select 1 from role r where r.organization_id = org and r.name = 'Vorstand')
  on conflict (organization_id, builtin_key) do nothing;
$$;

select ov_seed_builtin_roles(id) from organization;
