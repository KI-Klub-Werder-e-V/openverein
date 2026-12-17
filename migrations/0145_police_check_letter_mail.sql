-- Bestätigungsschreiben per E-Mail. Das Schreiben selbst wird nicht abgelegt: an der Nachricht hängt nur,
-- was beim Verschicken getippt wurde (Tätigkeit, Unterschrift ja/nein), das PDF entsteht im Versandarbeiter neu.
alter table message drop constraint message_kind_check;
alter table message add constraint message_kind_check check (kind in ('free', 'invoices', 'donation_receipts', 'mandate_forms', 'mandate_notices', 'prenotifications', 'police_check_letters'));
