## Context

Netxp:Verein hält alle Vereinsdaten zentral auf Netxp-Servern. Öffentlich dokumentiert sind nur die Excel-Exporte aus der Oberfläche. Eine API ist angekündigt (Preisrechner, Roadmap), aber nicht dokumentiert. Einen Vollexport und ein Format der Datensicherung gibt es öffentlich nicht. Das beste Abbild der vorhandenen Felder ist die Netxp-Dateibeschreibung für den Mitgliederimport (Februar 2024, proposal.md [Q1]). Ob der Export dieselben Überschriften und dasselbe Kreuzspalten-Layout liefert, ist offen (proposal.md, Fragen 1 bis 3). Das Handbuch [Q2] (262 Seiten) stammt von 2017 und wurde zuletzt im Mai 2025 geändert. Knopfnamen können abweichen. Neben Windows-Programm und Remote-Arbeitsplatz gibt es inzwischen ein browserbasiertes Vereinsportal [Q5], dessen Export unbekannt ist.

Der Campai-Importer hat das Muster gesetzt: ein Preset ist nur ein Label (`source_system`) plus Synonyme in der gemeinsamen Tabelle `TARGETS`. Anbieter-Code gibt es nur für das, was die generische Pipeline nicht kann.

## Goals / Non-Goals

Ziele: Mitglieder, SEPA-Mandate (1a) und Beitragszuordnungen (1b) einer Netxp-Mitgliederliste ohne Datenverlust und ohne doppelte Abrechnung übernehmen. Ein zweiter Lauf darf nichts duplizieren.

Nicht-Ziele: Buchhaltung, offene Forderungen, Kontoumsätze, Ehrungen, Zahler/Familien, Spartendaten, Abnahmebericht, Datensicherung (siehe Phasen in proposal.md).

## Decisions — Phase 1a

- **Generische Pipeline statt eigenem Pfad.** `netxp` kommt nur als Eintrag in `PRESETS` und als Synonyme in `TARGETS` dazu. Schon heute getroffen: Vorname, Nachname, Geschlecht, Geburtsdatum, PLZ, Ort, Email Privat, Telefon Privat, Handy, Eintrittsdatum, Austrittsdatum, IBAN, BIC, Kontoinhaber, Gruppen. Neu:
  - `membershipNumber`: `nr` (schwach)
  - `note`: `info` (schwach)
  - `country`: `lkz`; dazu in `countryCode` die Länderkennzeichen `D` → DE, `A` → AT, `CH` → CH (einbuchstabige Codes kommen heute als `null` zurück). Weitere Codes erst nach der Beispieldatei.
  - `departments`: `sparten`, `sparte`, `hauptsparte` (heute kennt das Ziel nur „Abteilung(en)“)
  - `mandateDate`: `sepalastschrifterteiltam`
  - `PAYMENT`: `bankeinzug` → Lastschrift, `barzahler` → bar. Die Handbuch-Codes 1/2/3 kommen nicht global in die Tabelle, sondern erst, wenn die Beispieldatei sie zeigt.

  Felder ohne Ziel (Titel, Namenszusatz, Geburtsname, Geburtsort, Beruf, Religion, Familienstand, Zusatzadresse, Firmenadresse, weitere Telefon- und E-Mail-Spalten, Briefanrede, Briefempfänger, Kreditinstitut, „Von Löschung nach DSGVO ausnehmen“, „Datum Sparte“, „Ablaufdatum Sparte“) bleiben in der Liste „nicht übernommen“. Der Admin kann sie auf eigene Felder legen (PR #168).
- **Synonym-Kollisionen testen.** Die Tabelle gilt für alle Presets. Jedes neue Synonym oben wird einzeln gegen die easyVerein- und Campai-Fixtures getestet; „Nr.“ und „Info“ sind kurz und kommen deshalb in die schwache Stufe (`WEAK`). Die bestehenden easyVerein- und Campai-Tests müssen unverändert grün bleiben.
- **Mitgliedsnummer als Schlüssel absichern.** Die Quell-ID fällt auf die Mitgliedsnummer zurück (`imports.ts`, `sourceId`). Eine XLSX-Zahlzelle darf führende Nullen nicht verlieren (Textzelle oder Zahlformat wie „00000“). Ob der Netxp-Export das braucht, zeigt die Beispieldatei; der Test mit einer Zahlzelle und einem zweiten Lauf ist Pflicht. Ist keiner Spalte die Mitgliedsnummer zugeordnet, zeigt der Probelauf bei `netxp` einen Hinweis, dass ein zweiter Lauf Dubletten anlegen kann. Ob Netxp Nummern wiederverwendet, ist Frage 10.
- **Kreuzspalten vor der Zuordnung zusammenfassen.** Eine reine Funktion `foldMarkedColumns(headers, rows)` macht aus Spalten mit dem Präfix „Sparte:“ bzw. „Gruppe:“ je Zeile eine Komma-Liste der mit X markierten Namen. Ergebnis sind die Spalten „Abteilungen“ und „Gruppen“, die bestehende Synonyme treffen. „Datum Sparte:“ und „Ablaufdatum Sparte:“ fasst sie nicht zusammen; sie bleiben „nicht übernommen“, und der Probelauf nennt sie (die Mitgliedschaft beginnt wie bei jedem Import am Importtag). Netxp kennt nur für fixe Gruppen Spalten; variable Gruppen hängen von Bedingungen ab und kommen nicht als Spalte [Q1], der Verein legt sie in OpenVerein als gespeicherte Ansicht neu an. Die Funktion läuft im Server vor `suggestMapping`, damit Probelauf und Commit dieselbe Eingabe sehen und der Plan-Hash stimmt. „Beitrag:“-Spalten fasst sie nicht zusammen, die liest der Beitragsimport.
- **Status nur prüfen, nicht abbilden.** Der Status kommt weiter aus den Daten. Bei `netxp` wird eine Spalte „Status“ nur gelesen:
  - „ausgetreten“ oder „verstorben“ ohne Austrittsdatum → Fehler.
  - „ausgetreten“ mit Austrittsdatum in der Zukunft → zulässig, das Mitglied kommt als gekündigt (`resigned`) mit diesem Datum. Netxp stellt künftige Austritte selbst auf „ausgetreten“ [Q1].
  - „Nichtmitglied“ ohne Eintrittsdatum → Person ohne Mitgliedschaft (Kontaktart `address`).
  - andere Werte → Hinweis. Wer sie behalten will, ordnet die Spalte zusätzlich dem Ziel „Gruppen“ zu; sonst gehen sie verloren (bewusstes Risiko bis zur Wertzuordnung, die die Hauptspec schon verlangt).
- **Kein Mandat ohne Referenz bei `netxp`.** Der heutige Mitgliederimport legt bei IBAN und Mandatsdatum ein Mandat an. Fehlt die Referenz, vergibt er eine neue und markiert das Mandat als schon eingezogen. Für Campai und easyVerein bleibt das so. Für `netxp` gilt:
  - Ohne Referenz → kein Mandat, Hinweis „Mandatsreferenz fehlt: Mandat nicht übernommen“.
  - „SEPA-Lastschrift erlaubt“ nicht gesetzt (leer, „Nein“) → kein Mandat, auch wenn „erteilt am“ gefüllt ist, Hinweis.
  - Wird kein Mandat übernommen, setzt die Zahlungsartspalte die Zahlungsart nicht auf Lastschrift (heute setzt sie `member.payment_method` allein, `imports.ts` ~Z. 389). Das Mitglied stünde sonst im Lastschriftlauf als „ohne Mandat“. Hinweis im Probelauf.
  - IBAN und BIC ohne Mandat werden nicht gespeichert. Sie kommen später mit Referenz über den bestehenden Mandatsimport (`source` = „Netxp“).
- **Kein `.xls`.** Der XLSX-Leser bleibt abhängigkeitsfrei. Für das alte Binärformat kommt keine neue Bibliothek dazu, sondern ein klarer Hinweis.
- **Kodierung und Zeilenumbrüche.** Keine neue Logik: CSV wird wie bisher als UTF-8 gelesen, sonst Windows-1252, und Zellen in Anführungszeichen dürfen Zeilenumbrüche enthalten. Neu sind nur Fixtures aus der Beispieldatei, die beides abdecken. Bekannte Grenze: eine UTF-8-Datei ohne BOM mit einem ungültigen Byte fällt ganz auf Windows-1252 zurück; der Probelauf zeigt dann kaputte Umlaute, die der Admin vor dem Import sieht.

## Decisions — Phase 1b (Beitragsimport)

- **Eigene Laufart `fees`.** Probelauf, Plan-Hash und Savepoint je Zeile wie der Mandatsimport. Der Commit nimmt zuerst `lockFees` (`src/server/fees/lock.ts`: „Take it first“), dann den Import-Lock `import:<org>`. Dasselbe gilt für die Rücknahme. Sonst kann ein Beitragslauf dazwischenlaufen.
- **Eingabe.** Dieselbe Mitglieder-Datei. Die Mitglieder werden über Quell-ID oder Mitgliedsnummer gefunden, nie angelegt. Dazu kommt je Netxp-Beitragsname eine Zuordnung `{ feePlanId, isMain, billedThrough }`. `billedThrough` gilt je Zuordnung, nicht vereinsweit, weil Beiträge mit verschiedenem Takt abgerechnet sein können.
- **Zeitraum.** `validFrom` = „Datum Beitrag: X“. Fehlt es, nimmt der Import das Eintrittsdatum und zeigt einen Hinweis. Das weicht bewusst von Netxp ab: Netxps eigener Import nimmt ohne Datum den 01.01. des laufenden Jahres an [Q1], was beim Export den echten Beginn verfälschen würde. `validTo` = „Ablaufdatum Beitrag: X“. `firstPeriodStart` = Tag nach `billedThrough`, falls `validFrom` davor liegt.
- **Keine Aufnahmegebühr für Übernahmen.** Die Engine berechnet Aufnahme- und Einmalgebühren mit der ersten Periode ab `max(firstPeriodStart, validFrom)` (`src/server/fees/engine.ts` ~Z. 171–183). Für importierte Zuordnungen mit `validFrom` vor `billedThrough` darf das nicht passieren: der Import vermerkt sie als schon berechnet (z. B. einen `billed`-Eintrag für den Slot `admission:<plan>` bzw. ein Flag an der Zuordnung; die Wahl fällt bei der Umsetzung). Test dazu ist Pflicht.
- **Verhältnis zur Hauptspec.** „Keine doppelte Abrechnung … nach der Migration“ leitet den zuletzt veranlagten Zeitraum aus importierten Rechnungen ab. Netxp-Rechnungen werden nicht importiert, deshalb ergänzt `billedThrough` diesen Weg: es ist die ausdrückliche Angabe für Anbieter ohne Rechnungsimport. Gibt es für eine Zuordnung beides, gilt das spätere Datum.
- **Regeln prüfen.** Es gibt keine Anwendungslogik zum Wiederverwenden; `POST /members/:id/fee-assignments` verlässt sich auf die DB-Constraints `fee_assignment_one_main` (ein Hauptbeitrag je Mitglied zu jedem Datum) und `fee_assignment_no_overlap` (keine Überschneidung derselben Beitragsart beim selben Mitglied, `migrations/0004_fees_invoices.sql`). Neu kommt eine reine Funktion, die Probelauf und Commit teilen: sie prüft je Mitglied die Hauptbeitragszeiträume und je Beitragsart die Zeiträume gegen bestehende und gegen andere Zuordnungen derselben Datei. Eine Verletzung ist ein Zeilenfehler. Die Constraints bleiben das Netz im Commit (Savepoint, Zeilenfehler).
- **Sonderfälle.** Eine Zelle mit Betrag statt X (freier Beitrag) wird gemeldet und nicht übernommen. „Zahlart Beitrag: X“ wird nicht übernommen (Hinweis), weil die Zahlungsart in OpenVerein am Mitglied hängt. Eine bestehende gleiche Zuordnung wird übersprungen, so legt ein zweiter Lauf nichts doppelt an.
- **Rücknahme des Beitragslaufs.** Sie löscht die Zuordnungen des Laufs und verlangt `fees:write` für den ganzen Verein. Hat eine davon schon eine Veranlagung, wird die Rücknahme verweigert und die Zuordnung benannt. `assignmentEverBilled` ist heute eine Closure in `routes/fees.ts` und wandert dafür in den Beitragsservice.
- **Rücknahme des Mitgliederlaufs danach.** Schon abgedeckt: die Rücknahme eines Mitgliederlaufs verweigert heute, wenn Beitragszuordnungen auf seinen Mitgliedern liegen (Blocker „Beitragszuordnungen“ in `imports.ts`). Der Admin nimmt also zuerst den Beitragslauf zurück. Ein Szenario sichert das ab.

## Risks / Trade-offs

- Die Feldnamen stammen aus der Import- und nicht aus der Exportbeschreibung. Bis eine echte Datei vorliegt, ist jede Fixture eine Annahme. Deshalb blockiert tasks.md 0.1 die Umsetzung.
- Die zwei offiziellen Quellen widersprechen sich. Die Dateibeschreibung [Q1] verlangt Präfixe („Sparte: Name“, „Gruppe: Name“, „Beitrag: Name“), Zahlart als Bar/Lastschrift/Überweisung. Das Handbuch [Q2, gedruckt S. 204–205, „Import einer CSV / Excel Datei“] nennt die Spalten nur mit dem Sparten-, Gruppen-, Ehrungs- oder Beitragsgruppennamen ohne Präfix, die Zahlart als 1/2/3 und das Geschlecht als W/0/Frau bzw. M/1/Herr. Der Export kann keinem von beiden folgen. Ohne Präfix kann `foldMarkedColumns` die Spalten nicht erkennen; dann braucht es eine Auswahl im UI (Fragen 2 und 3).
- Liefert der Export Beiträge nicht als Kreuzspalten, braucht der Beitragsimport ein anderes Eingabeformat (zum Beispiel die Beitragsliste). Die Entscheidung fällt nach der Beispieldatei.
- Ohne Mandatsreferenzen kann der Verein nach dem Wechsel erst einziehen, wenn die Mandate neu erfasst oder die Referenzen nachgeliefert sind. Ändert sich die Gläubiger-ID, sind alle übernommenen Mandate ungültig. Mandate ohne Einzug seit 36 Monaten sind verfallen.
- Größtes Risiko für doppelte Abrechnung ist die Umstellung selbst: zieht Netxp bis Vertragsende weiter ein, zahlen Mitglieder doppelt. Das löst kein Code, sondern die Checkliste und Frage 12.
- Offene Forderungen aus Netxp übernimmt der Import nicht. Der Verein muss sie vor dem Wechsel einziehen oder außerhalb führen.
