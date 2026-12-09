## ADDED Requirements

### Requirement: Netxp-Voreinstellung
Das System MUSS (SHALL) für den Mitgliederimport die Voreinstellung `netxp` anbieten. Sie MUSS die Feldnamen der Netxp-Mitgliederliste als Spaltenvorschläge erkennen, groß/klein-, akzent- und satzzeichenunabhängig, und dieselbe Pipeline mit Probelauf, Plan-Hash, Quell-ID und Rücknahme verwenden. Personen und Mandate MÜSSEN als Quellsystem „Netxp“ tragen. Unbekannte Spalten MÜSSEN als nicht übernommen gelistet werden und von Hand zuordenbar bleiben. Die neuen Synonyme DÜRFEN die Vorschläge für easyVerein- und Campai-Dateien NICHT ändern. Länderkennzeichen wie „D“ und „A“ MÜSSEN als DE und AT erkannt werden. Ist bei `netxp` keine Spalte der Mitgliedsnummer zugeordnet, MUSS der Probelauf darauf hinweisen.

#### Scenario: Netxp-Mitgliederliste
- **WHEN** ein Admin eine Netxp-Mitgliederliste mit „Nr.“, „Vorname“, „Nachname“, „Email Privat“, „Eintrittsdatum“ und „LKZ“ = „D“ hochlädt
- **THEN** schlägt der Probelauf Mitgliedsnummer, Vorname, Nachname, E-Mail, Eintrittsdatum und Land vor, und das Land ist DE

#### Scenario: Zweiter Lauf
- **WHEN** dieselbe Netxp-Datei zweimal importiert wird, auch mit der Mitgliedsnummer als XLSX-Zahlzelle
- **THEN** zeigt der zweite Probelauf nur Aktualisierungen und übersprungene Zeilen

#### Scenario: Umlaute und mehrzeilige Zelle
- **WHEN** eine Netxp-CSV in Windows-1252 oder in UTF-8 Umlaute in Namen und eine „Info“-Zelle mit Zeilenumbruch enthält
- **THEN** zeigt der Probelauf die Umlaute richtig und die Info als eine Notiz mit Zeilenumbruch

### Requirement: Netxp-Kreuzspalten für Sparten und Gruppen
Das System MUSS (SHALL) bei `netxp` Spalten der Form „Sparte: Name“ und „Gruppe: Name“ vor der Zuordnung je Zeile zu einer Liste der mit X markierten Namen zusammenfassen, Sparten als Gruppen der Art `division` und Gruppen als Gruppen der Art `segment` importieren und Probelauf und Import auf dieselbe zusammengefasste Eingabe stützen. Spalten „Datum Sparte: Name“ und „Ablaufdatum Sparte: Name“ MÜSSEN als nicht übernommen gemeldet werden.

#### Scenario: Zwei Sparten
- **WHEN** eine Zeile in „Sparte: Fußball“ und „Sparte: Tennis“ ein X hat
- **THEN** listet der Probelauf beide als Abteilungen und das Mitglied tritt beim Import beiden bei

### Requirement: Netxp-Status als Prüfung
Das System MUSS (SHALL) bei `netxp` den Mitgliedsstatus weiter aus Ein- und Austrittsdatum ableiten und eine Spalte „Status“ nur prüfen: „ausgetreten“ oder „verstorben“ ohne Austrittsdatum MUSS ein Zeilenfehler sein, „ausgetreten“ mit künftigem Austrittsdatum MUSS ein gekündigtes Mitglied mit diesem Datum ergeben, „Nichtmitglied“ ohne Eintrittsdatum MUSS eine Person ohne Mitgliedschaft ergeben, jeder andere Wert MUSS als Hinweis erscheinen. Eine spätere Wertzuordnung für Status DARF die Fehlerregel „ausgetreten ohne Austrittsdatum“ NICHT aufheben.

#### Scenario: Ausgetreten ohne Datum
- **WHEN** eine Zeile den Status „ausgetreten“ und kein Austrittsdatum hat
- **THEN** meldet der Probelauf einen Fehler und die Zeile wird nicht als aktives Mitglied angelegt

#### Scenario: Ausgetreten zum Jahresende
- **WHEN** eine Zeile den Status „ausgetreten“ und ein Austrittsdatum in der Zukunft hat
- **THEN** wird das Mitglied als gekündigt mit diesem Austrittsdatum importiert

### Requirement: Netxp-Mandate nur mit Referenz
Das System MUSS (SHALL) bei `netxp` ein SEPA-Mandat nur übernehmen, wenn die Zeile IBAN, Mandatsdatum, Mandatsreferenz und eine gesetzte „SEPA-Lastschrift erlaubt“ hat. Fehlt eines davon, MUSS der Probelauf das als Hinweis nennen, es DARF KEIN Mandat mit neu vergebener Referenz entstehen, und die Zahlungsart DARF NICHT auf Lastschrift gesetzt werden.

#### Scenario: Mandat ohne Referenz
- **WHEN** eine Zeile IBAN und „SEPA-Lastschrift erteilt am“, aber keine Mandatsreferenz hat
- **THEN** wird das Mitglied importiert, aber kein Mandat angelegt, und der Probelauf sagt, warum

#### Scenario: Lastschrift nicht erlaubt
- **WHEN** eine Zeile Mandatsreferenz und „erteilt am“ hat, „SEPA-Lastschrift erlaubt“ aber leer ist, und die Zahlungsart „Lastschrift“ lautet
- **THEN** entsteht kein Mandat, die Zahlungsart wird nicht Lastschrift, und der Probelauf nennt beides

### Requirement: Altes Excel-Format abweisen
Die Importseite MUSS (SHALL) eine `.xls`-Datei vor dem Hochladen abweisen und dazu auffordern, sie in Excel als `.xlsx` oder CSV zu speichern.

#### Scenario: XLS-Datei
- **WHEN** ein Admin eine `.xls`-Datei wählt
- **THEN** sieht er den Hinweis und es wird nichts an die API geschickt

### Requirement: Import von Beitragszuordnungen
Das System MUSS (SHALL) Beitragszuordnungen aus einer Mitgliederdatei mit Spalten der Form „Beitrag: Name“ importieren, mit Probelauf, Plan-Hash und Rücknahme. Mitglieder MÜSSEN über Quell-ID oder Mitgliedsnummer gefunden und DÜRFEN NICHT angelegt werden. Jeder Beitragsname MUSS vom Admin einer bestehenden Beitragsart als Haupt- oder Zusatzbeitrag zugeordnet werden, Beitragsarten DÜRFEN NICHT angelegt werden. Beginn ist das Datum der Datumsspalte des Beitrags; fehlt es, ist Beginn das Eintrittsdatum und der Probelauf MUSS darauf hinweisen. Ende ist das Ablaufdatum. Der Admin MUSS je Zuordnung angeben, bis wann der alte Anbieter abgerechnet hat; kein Zeitraum davor DARF abgerechnet werden, und eine übernommene Zuordnung, die davor beginnt, DARF KEINE Aufnahme- oder Einmalgebühr auslösen. Liegt aus importierten Rechnungen ein späterer abgerechneter Zeitraum vor (Anforderung „Keine doppelte Abrechnung … nach der Migration“), gilt der spätere. Probelauf und Import MÜSSEN dieselbe Prüfung verwenden: ein Hauptbeitrag je Mitglied zu jedem Datum, keine Überschneidung derselben Beitragsart beim selben Mitglied, gegen bestehende und gegen andere Zuordnungen der Datei; eine Verletzung MUSS ein Zeilenfehler sein. Zellen mit Betrag statt X MÜSSEN gemeldet und nicht übernommen werden, eine Zahlartspalte je Beitrag MUSS als nicht übernommen gemeldet werden, eine bestehende gleiche Zuordnung MUSS übersprungen werden. Import und Rücknahme MÜSSEN `imports:write` und `fees:write` für den ganzen Verein verlangen, sich mit Beitragsläufen serialisieren und nur Mitglieder des eigenen Vereins betreffen.

#### Scenario: Schon abgerechnet
- **WHEN** der Admin „abgerechnet bis 31.12.2026“ angibt und ein Beitrag seit 01.01.2020 läuft
- **THEN** beginnt die erste abzurechnende Periode am 01.01.2027

#### Scenario: Verschiedener Takt
- **WHEN** ein jährlicher Beitrag „abgerechnet bis 31.12.2026“ und ein quartalsweiser Beitrag „abgerechnet bis 31.03.2027“ zugeordnet wird
- **THEN** beginnt der jährliche am 01.01.2027 und der quartalsweise am 01.04.2027

#### Scenario: Keine Aufnahmegebühr für langjährige Mitglieder
- **WHEN** ein Beitrag mit Aufnahmegebühr für ein Mitglied seit 2015 übernommen wird
- **THEN** berechnet der erste Beitragslauf keine Aufnahmegebühr

#### Scenario: Zwei Hauptbeiträge
- **WHEN** eine Zeile zwei Beiträge markiert, die beide als Hauptbeitrag zugeordnet sind, im selben Zeitraum
- **THEN** meldet der Probelauf für diese Zeile einen Fehler und importiert die übrigen Zeilen

#### Scenario: Rücknahme nach Beitragslauf
- **WHEN** eine importierte Zuordnung schon veranlagt wurde
- **THEN** wird die Rücknahme des Beitragsimports verweigert und die Zuordnung benannt

#### Scenario: Mitgliederlauf nach Beitragslauf zurücknehmen
- **WHEN** ein Admin einen Mitgliederlauf zurücknehmen will, auf dessen Mitgliedern ein nicht zurückgenommener Beitragslauf Zuordnungen angelegt hat
- **THEN** wird die Rücknahme verweigert, bis der Beitragslauf zurückgenommen ist
