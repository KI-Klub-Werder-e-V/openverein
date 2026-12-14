## 1. Daten und Text

- [x] 1.1 Migration `0139_police_check_letter.sql`, Spalte in `src/server/db.ts`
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
- [x] 3.3 Sammelknopf und „Text des Schreibens“ auf der Liste

## 4. Prüfen

- [x] 4.1 Tests in `tests/policeChecks.test.ts`: Standardtext, eigener Text, Zurücksetzen, PDF, fehlendes Geburtsdatum, Sammel-PDF, Rechte
- [x] 4.2 Brief rendern und ansehen (Umbruch, Unterschriftenzeilen, eine Seite)
- [ ] 4.3 e2e: Schreiben aus dem Mitglied, Sammel-PDF, Text ändern und zurücksetzen
- [x] 4.4 Anleitung: Kapitel 2, Abschnitt 10.3
