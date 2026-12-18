-- The PayPal app an order was created with (change paypal-absicherung). An order can only be captured by that app:
-- after a switch (sandbox → live, other client id) its claim is released instead of blocking the invoice.
-- Null on rows from before this migration: those are treated as belonging to the current app.
alter table paypal_payment
  add column env text check (env in ('sandbox', 'live')),
  add column client_id text;
