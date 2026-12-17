-- Abgelehnte Haushalts-Vorschläge: „diese Mitglieder gehören nicht zusammen“.
-- Der Schlüssel ist die (sortierte) Mitglieder-Menge, nicht die IBAN: Zieht später ein
-- Geschwisterkind nach, ist das eine andere Gruppe und darf wieder vorgeschlagen werden.
-- Auf ein Array geht kein Fremdschlüssel; gelöschte Mitglieder lassen eine Zeile zurück,
-- die nie wieder passt. Der Verein-Purge nimmt sie über organization_id mit.
create table household_suggestion_dismissal (
  organization_id uuid not null references organization(id),
  member_ids uuid[] not null check (array_length(member_ids, 1) >= 2),
  dismissed_by uuid references app_user(id),
  dismissed_at timestamptz not null default now(),
  primary key (organization_id, member_ids)
);
