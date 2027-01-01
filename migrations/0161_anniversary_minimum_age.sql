ALTER TABLE organization
  ADD COLUMN anniversary_minimum_age smallint
  CHECK (anniversary_minimum_age BETWEEN 0 AND 120);
