ALTER TABLE club_group ADD COLUMN blsv_sport text
  CHECK (blsv_sport ~ '^[0-9]{1,10}$');
