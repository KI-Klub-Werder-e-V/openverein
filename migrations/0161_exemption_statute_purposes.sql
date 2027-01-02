-- Optional accusative phrasing of the charitable purposes for § 60a AO notices
-- ("Wir fördern nach unserer Satzung …"), keeping the official BMF wording intact.
alter table organization
  add column if not exists exemption_statute_purposes text;
