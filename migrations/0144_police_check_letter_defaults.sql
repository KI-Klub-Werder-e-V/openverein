-- Vorgaben für das Bestätigungsschreiben: die Tätigkeit, wenn sie nicht aus den Gruppen kommen soll,
-- und ob die hinterlegte Unterschrift aufgedruckt wird. Leer = je Mitglied aus den Gruppen.
alter table organization add column police_check_letter_activity text not null default '';
alter table organization add column police_check_letter_signature boolean not null default true;
