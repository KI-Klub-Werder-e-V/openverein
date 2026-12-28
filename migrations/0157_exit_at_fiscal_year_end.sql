-- "Austritt möglich zum Ende des Geschäftsjahres": the exit date is rounded up to the last day of the fiscal year that
-- the ledger settings define (fiscal_year_start_month), not to 31 December.
alter table organization drop constraint organization_exit_at_check;
alter table organization add constraint organization_exit_at_check
  check (exit_at in ('any_day', 'month_end', 'quarter_end', 'half_year_end', 'year_end', 'fiscal_year_end'));
