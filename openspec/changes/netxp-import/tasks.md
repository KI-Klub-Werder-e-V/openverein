## 0. Vorbedingung
- [ ] 0.1 Beispielexport des Pilotvereins liegt vor (alle Spalten, nur Testdaten oder anonymisiert, keine echten IBANs oder Geburtsdaten; echte Daten nur mit AVV); offene Fragen 1–7, 9, 10 und 12 aus proposal.md beantwortet; design.md bei Abweichungen angepasst

## 1. Phase 1a: Mitgliederimport (Preset `netxp`, keine Migration)
- [ ] 1.1 `PRESETS.netxp = 'Netxp'`; neue Synonyme laut design.md (`nr`, `info` schwach; `lkz`; `sparten`, `sparte`, `hauptsparte`; `sepalastschrifterteiltam`); `PAYMENT` um `bankeinzug`, `barzahler`; `countryCode` um `D`, `A`, `CH`
- [ ] 1.2 `foldMarkedColumns`: „Sparte: X“ / „Gruppe: X“ mit X → „Abteilungen“ / „Gruppen“, serverseitig vor der Zuordnung (Plan-Hash gleich in Probelauf und Commit); „Datum/Ablaufdatum Sparte“ als nicht übernommen melden
- [ ] 1.3 Status-Prüfung für `netxp`: ausgetreten/verstorben ohne Austrittsdatum = Fehler; ausgetreten mit künftigem Austrittsdatum = gekündigt; Nichtmitglied ohne Eintrittsdatum = Person ohne Mitgliedschaft; sonst Hinweis
- [ ] 1.4 `netxp`: kein Mandat ohne Referenz oder ohne „SEPA-Lastschrift erlaubt“; dann keine Zahlungsart Lastschrift und keine Bankdaten, Hinweis im Probelauf; andere Presets unverändert
- [ ] 1.5 XLSX: führende Nullen der Mitgliedsnummer bleiben erhalten (falls die Beispieldatei Zahlzellen hat); Hinweis, wenn bei `netxp` keine Spalte auf Mitgliedsnummer zeigt
- [ ] 1.6 UI: Quelle „Netxp“ mit Checkliste (Filter zurücksetzen inkl. Ausgetretene, Spalten hinzufügen, Liste exportieren „Ja“, WebFile-Schritte laut Remote-Anleitung, erst nach dem letzten Netxp-Einzug einziehen)
- [ ] 1.7 UI: `.xls` abweisen mit Hinweis „in Excel als .xlsx oder CSV speichern“
- [ ] 1.8 Texte deutsch, Du-Form, nur Tokens aus `tokens.css`
- [ ] 1.9 Fixtures `tests/fixtures/netxp/` aus dem Beispielexport (nicht aus der Importbeschreibung allein), mit Umlauten in Windows-1252 und UTF-8 und einer mehrzeiligen „Info“-Zelle
- [ ] 1.10 Vitest: jedes neue Synonym gegen easyVerein-/Campai-Fixtures, Kreuzspalten, Status-Prüfung, Mandats- und Zahlungsartregel, „erlaubt = Nein“, LKZ „D“, Mitgliedsnummer als XLSX-Zahl plus zweiter Lauf ohne Dubletten, Kodierung, mehrzeilige Zelle
- [ ] 1.11 E2E: Netxp-Datei hochladen, Mitglieder importieren, Rücknahme

## 2. Phase 1b: Beitragsimport (erst nach Beispieldatei mit Beitragsspalten)
- [ ] 2.1 Migration mit der nächsten freien Nummer zum Zeitpunkt der Umsetzung (gegen offene PRs prüfen): `import_run.kind` um `fees`, `fee_assignment.import_run_id`
- [ ] 2.2 zod-Schemas und Routen `POST /imports/fees/preview`, `POST /imports/fees` (Tag `imports`), Berechtigung `imports:write` + `fees:write` ganzer Verein
- [ ] 2.3 Reine Prüffunktion für Probelauf und Commit: ein Hauptbeitrag je Datum, keine Überschneidung derselben Beitragsart, gegen bestehende und dateiinterne Zuordnungen
- [ ] 2.4 Plan: Mitglied per Quell-ID oder Nummer, Zuordnung Beitragsname → Beitragsart mit `billedThrough` je Zuordnung, Datum/Ablaufdatum (fehlt Datum: Eintrittsdatum + Hinweis), freie Beiträge und Zahlart melden, Dubletten überspringen
- [ ] 2.5 Übernommene Zuordnungen mit `validFrom` vor `billedThrough` lösen keine Aufnahme- oder Einmalgebühr aus
- [ ] 2.6 Commit: `lockFees` zuerst, dann Import-Lock, Plan-Hash-Prüfung (409), Savepoint je Zeile, Audit in derselben Transaktion
- [ ] 2.7 `assignmentEverBilled` aus `routes/fees.ts` in den Beitragsservice ziehen
- [ ] 2.8 `GET /imports`, `runDto`/`toRunDto` und `POST /imports/:id/rollback` für `fees`: `lockFees` zuerst, `fees:write` ganzer Verein, verweigert bei Veranlagung
- [ ] 2.9 UI: Modus „Beiträge“ (Zuordnung Netxp-Beitrag → Beitragsart, Haupt/Zusatz, „In Netxp abgerechnet bis“ je Zuordnung, Probelauf, Import, Rücknahme); Laufliste und Rücknahmetext für Art `fees`
- [ ] 2.10 Vitest: Hauptbeitrag-Konflikt, abgerechnet-bis je Takt (jährlich und quartalsweise), keine Aufnahmegebühr, freier Beitrag, Rücknahme verweigert, Mitgliederlauf-Rücknahme blockiert durch Beitragslauf, Org-Isolation, Berechtigungen
- [ ] 2.11 E2E: Beiträge zuordnen und importieren, Rücknahme
