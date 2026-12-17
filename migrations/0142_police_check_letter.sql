-- Confirmation letter for the extended police certificate: it is both the written request under
-- § 30a Abs. 2 BZRG (without it no extended certificate is issued) and the proof of the voluntary,
-- charitable purpose that makes fee 1130 go away (Vorbemerkung 1.1.3 of the schedule to § 4 (1) JVKostG).
-- Only the wording is stored, never the fact that a letter was printed for a person: the letter says
-- nothing about a certificate, and § 72a (5) SGB VIII keeps the records as small as possible.
alter table organization add column police_check_letter_template text check (char_length(police_check_letter_template) <= 4000);
