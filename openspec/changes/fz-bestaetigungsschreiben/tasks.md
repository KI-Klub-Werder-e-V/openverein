## 1. Daten und Text

- [x] 1.1 Migration `0140_police_check_letter.sql`, Spalte in `src/server/db.ts`
- [x] 1.2 Standardtext, Platzhalterliste, Warnungen und Tätigkeitsvorschlag in `src/shared/policeChecks.ts`
- [x] 1.3 `fill()` in `src/shared/mail.ts` für beliebige Platzhaltermengen öffnen

## 2. Brief und Routen

- [x] 2.1 Briefkopf aus dem Mandatsformular nach `src/server/letterhead.ts` ziehen, Mandatsformular darauf umstellen
- [x] 2.2 `src/server/members/policeCheckLetter.ts`: Vereinsdaten, Personen, Satz zur Gemeinnützigkeit, Brief
- [x] 2.3 Einstellungen um Wortlaut und Zurücksetzen erweitern
- [x] 2.4 `POST /members/:id/police-checks/letter.pdf` und `POST /police-checks/letters.pdf`

## 3. Oberfläche

- [x] 3.1 `downloadPdf()` nach `src/web/lib/api.ts` ziehen, die drei Aufrufer umstellen
- [x] 3.2 Knopf und Tätigkeitsfeld im Mitglied, nur bei Pflicht aus einer Gruppe
- [x] 3.3 Sammelknopf und „Text des Schreibens“ auf der Liste (in 6.2 und 6.3 abgelöst)

## 4. Prüfen

- [x] 4.1 Tests in `tests/policeChecks.test.ts`: Standardtext, eigener Text, Zurücksetzen, PDF, fehlendes Geburtsdatum, Sammel-PDF, Rechte
- [x] 4.2 Brief rendern und ansehen (Umbruch, Unterschriftenzeilen, eine Seite)
- [x] 4.3 e2e: Schreiben aus dem Mitglied, Sammel-PDF, Text ändern und zurücksetzen
- [x] 4.4 Anleitung: Kapitel 2, Abschnitt 10.3

## 5. Die hinterlegte Unterschrift

- [x] 5.1 Migration `0141_club_signature.sql` und `organization.signature_file_id`
- [x] 5.2 `POST`/`DELETE`/`GET /organization/signature`, nicht öffentlich, in der Demo gesperrt
- [x] 5.3 Einstellungen → Verein: hochladen oder auf dem Schirm zeichnen, Vorschau, entfernen
- [x] 5.4 Brief druckt die Unterschrift auf die Linie; Haken „Hinterlegte Unterschrift einsetzen“
- [x] 5.5 Test über Hochladen, beide Briefe und das Entfernen
- [x] 5.6 Anleitung: Abschnitt über die Unterschrift

## 6. Nach dem Durchsehen ergänzt

- [x] 6.1 Fußzeile mit Anschrift, Vereinsregister, Telefon und E-Mail; eine breite Unterschriftenzeile statt zweier
- [x] 6.2 Auswahlkästchen je Zeile und Auswahlleiste in der Liste, Muster wie in der Mitgliederliste
- [x] 6.3 Eigener Reiter „Einstellungen“ beim Modul: Gültigkeit, Vorgabe-Tätigkeit, Unterschrift-Schalter, Text
- [x] 6.4 Migration `0142_police_check_letter_defaults.sql`; weggelassene Felder bleiben unverändert
- [x] 6.5 Tätigkeit und Unterschrift auch beim Stapel, mit Warnung ohne ableitbare Tätigkeit
- [x] 6.6 Migration `0143_police_check_letter_mail.sql`, Nachrichtenart `police_check_letters`, Systemvorlage
- [x] 6.7 `POST /police-checks/letters/send`: Sperre gegen Doppelversand, Bereichsprüfung für Kommunikation, Liste zum Drucken
- [x] 6.8 Versandarbeiter baut das Schreiben beim Verschicken, nichts wird abgelegt
- [x] 6.9 Test bis in den Posteingang und Test über die Bereichsprüfung
- [x] 6.10 Anleitung: Abschnitt 10.3 und 10.4 auf den neuen Stand

## 7. Aus dem Review

- [x] 7.1 Brieftext braucht zusätzlich `settings: write`; Test mit einer Rolle, die nur `proofs: write` hat und dennoch Gültigkeit, Tätigkeit und Unterschrift-Schalter setzen darf
- [x] 7.2 Unterschrift nimmt nur noch PNG und JPG: pdfkit druckt kein WebP, sonst scheiterte erst das fertige Schreiben. Dateifeld, Fehlertexte, Spec und Anleitung mit
