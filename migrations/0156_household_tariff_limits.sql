alter table fee_plan
  add column household_max_members integer check (household_max_members between 2 and 30),
  add constraint fee_plan_household_size check (
    household_max_members is null or (household_min_members is not null and household_max_members >= household_min_members)
  );
