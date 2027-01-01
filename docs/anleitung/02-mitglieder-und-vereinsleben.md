# 2. Mitglieder, Vereinsleben und Mitgliederportal

Dieses Kapitel erklärt alles rund um Mitglieder: anlegen, finden, kündigen, Gruppen, Aufnahme, Termine, E-Mails, Dokumente, Versammlungen, Führungszeugnisse, das Mitgliederportal und den Datenschutz.

Geld steht in anderen Kapiteln: Beiträge, Haushaltsrabatt und Rechnungen in **[Kapitel 3](03-beitraege-und-rechnungen.md)**, Bank, SEPA-Mandate und Lastschriften in **[Kapitel 4](04-bank-und-sepa.md)**.

So liest Du die Anleitung:

- „…“ ist eine Beschriftung, die genau so in OpenVerein steht.
- **Menü → Seite → „Knopf“** ist ein Klickweg. Das Menü ist die Leiste links (auf dem Handy hinter dem Menü-Symbol oben).
- Was Du siehst, hängt von Deiner Rolle ab. Fehlt Dir ein Knopf, fehlt Dir meist das Schreibrecht. Das stellt ein Admin unter **Einstellungen → „Rollen“** ein.
- **Strg+K** (Mac: ⌘K) öffnet überall die Suche. Sie findet Mitglieder und springt zu jeder Seite.

---

## 1. Mitglieder

### 1.1 Mitglied anlegen

1. **Mitglieder → „Mitglied anlegen“** (oder Taste `n` in der Liste).
2. Oben wählen: „Person“ oder „Firma oder Verein“.
3. Pflicht ist nur „Nachname“ (bei Firmen „Name der Firma oder des Vereins“). Dazu kommen „E-Mail“, Anschrift, „Eintritt“ (vorbelegt mit heute) und „Geburtsdatum“.
4. Unter „Gruppen“ gleich die Abteilungen ankreuzen.
5. Soll die Person noch nicht aufgenommen sein: „Erst als Antrag erfassen (noch nicht aufgenommen)“ ankreuzen.
6. „Anlegen“. Das Mitglied öffnet sich rechts.

Die Mitgliedsnummer vergibt OpenVerein selbst. Das Muster stellst Du unter **Einstellungen → „Verein“ → Abschnitt „Mitgliedschaft“ → „Mitgliedsnummern“** ein.

Gibt es eigene Felder mit „Pflichtfeld bei neuen Mitgliedern“, erscheinen sie im Anlegen-Formular.

### 1.2 Mitglied bearbeiten

Klick in der Liste auf eine Zeile. Rechts öffnet sich das Mitglied mit diesen Abschnitten:

| Abschnitt | Was drin steht |
|---|---|
| „Hinweise“ | Lücken, z. B. „Keine Kontaktdaten erfasst.“ oder „Zahlt per Lastschrift, aber es gibt kein gültiges Mandat.“ |
| „Kontakt“ | Name, E-Mail, Telefon, Anschrift, Geburtsdatum, Geschlecht, „Post per“ (E-Mail, Brief, Keine Post), „Notiz“ |
| „Mitgliedschaft“ | Eintritt, Kündigung, Austritt, Bescheinigung, Portal-Code |
| „Gruppen“ | Gruppenzugehörigkeit mit Datum, als Linien |
| „Weitere Angaben“ | Eigene Felder, mit „Ändern“ |
| „E-Rechnung“ | Nur bei Firmen oder wenn XRechnung gewählt ist |
| Mandat, Beiträge | Siehe [Kapitel 3](03-beitraege-und-rechnungen.md) und [Kapitel 4](04-bank-und-sepa.md) |
| „E-Mails“ | Die letzten acht Mails an diese Person mit Zustellstand |
| „Kontaktverlauf“ | Anrufe, Treffen, Briefe |
| „Dateien“ | z. B. unterschriebener Antrag |
| „Datenschutz“ | Einwilligungen, Auskunft, Löschsperre, Anonymisieren |
| „Verlauf“ | Wer wann was geändert hat |

Einzelne Werte änderst Du direkt: auf den Wert klicken, ändern, „Speichern“.

Ein Mitglied löschen geht nicht. Wer geht, wird gekündigt (1.6). Wer doppelt da ist, wird als Dublette archiviert (1.8). Personenbezogene Daten entfernst Du mit „Anonymisieren …“ (Abschnitt 9).

### 1.3 Status

| Status | Bedeutung |
|---|---|
| „Antrag“ | Erfasst, aber noch nicht aufgenommen |
| „Künftig“ | Aufgenommen, Eintritt liegt in der Zukunft |
| „Aktiv“ | Mitglied |
| „Gekündigt“ | Kündigung erfasst, Austritt liegt in der Zukunft |
| „Ehemalig“ | Austrittsdatum ist vorbei |
| „Abgelehnt“ | Antrag abgelehnt |

„Künftig“ wird am Eintrittstag „Aktiv“, „Gekündigt“ wird am Tag nach dem Austritt „Ehemalig“. Das macht OpenVerein stündlich von selbst.

Einen Antrag entscheidest Du im Mitglied unter „Mitgliedschaft“: „Aufnehmen“ (mit „Eintritt zum“) oder „Ablehnen“.

### 1.4 Eigene Felder

Für Angaben wie Trikotgröße oder Lizenznummer.

1. **Einstellungen → „Felder“ → „Feld hinzufügen“**.
2. „Bezeichnung“ und „Typ“ wählen: „Text“, „Mehrzeiliger Text“, „Zahl“, „Datum“, „Ja/Nein“, „Auswahl“, „Mehrfachauswahl“. Bei Auswahl: „Auswahlmöglichkeiten (eine pro Zeile)“.
3. Optional: „Pflichtfeld bei neuen Mitgliedern“ und „Sensibel (z. B. Gesundheit): nur für Zugänge für den ganzen Verein“.
4. „Feld anlegen“.

Unter der Bezeichnung steht der Platzhalter, z. B. `{{custom.trikotgroesse}}`. Den kannst Du in E-Mails nutzen. Sensible Felder stehen nie in E-Mails.

Ein Feld, das Du nicht mehr brauchst: „Archivieren“ (Werte bleiben) oder „Löschen …“ (dafür den Namen des Feldes eintippen).

Die Werte trägst Du im Mitglied unter „Weitere Angaben“ → „Ändern“ ein.

### 1.5 Suchen, filtern, Ansichten speichern

Auf **Mitglieder**:

- **Suchfeld** (Taste `/`): Name, Nummer, Ort oder E-Mail.
- **Ansicht** oben: „Aktuell“, „Aktiv“, „Anträge“, „Gekündigt“, „Ehemalige“. Ehemalige erscheinen nur unter „Ehemalige“.
- **Spalten**: Wähle „Austrittsgrund“, um die erfassten Gründe direkt in der Liste zu lesen. Für die Jahreshauptversammlung kannst Du unter „Ehemalige“ den Austrittszeitraum auf das Vorjahr eingrenzen und nach „Austrittsgrund“ sortieren.
- **„Alle Gruppen“**: auf eine Gruppe eingrenzen.
- **„Filter“**: „Zahlweise“, „SEPA-Mandat“, „Alter (volle Jahre)“, „Eintritt“ von/bis, „Austritt (zeigt auch Ehemalige)“, „Haushalt“, „Mit offenen Posten“, „Eigenes Feld“ mit „Wert“. Dann „Anwenden“. Einige Filter siehst Du nur mit den passenden Rechten (z. B. Alter nur mit Recht auf Geburtsdaten).

**Ansicht speichern:**

1. Suche und Filter einstellen.
2. „Filter“ öffnen → unten „Als Ansicht speichern“ → „Name“ eingeben.
3. Mit Einstellungsrechten kannst Du unter „Teilen mit“ eine Rolle wählen. Sonst gilt „nur mir“.
4. „Speichern“.

Gespeicherte Ansichten öffnest Du in der Liste über „Ansichten …“. Löschen geht im Filter-Fenster mit „löschen“.

Tipp: Suche und Filter stehen in der Adresszeile. Du kannst den Link an andere schicken.

### 1.6 Sammelaktionen

1. In der Liste Mitglieder ankreuzen. Das Kästchen im Tabellenkopf wählt alle sichtbaren. Danach erscheint „Alle … Treffer auswählen“ für alle Treffer (höchstens 5.000).
2. In der Leiste eine Gruppe und den „Stichtag“ wählen.
3. „Zur Gruppe hinzufügen“ oder „Gruppe beenden“.
4. OpenVerein zeigt, wen es betrifft. „Ja, ausführen“.

Bei mehr als 100 Mitgliedern läuft das im Hintergrund. Unten rechts siehst Du, wann es fertig ist.

„E-Mail schreiben“ öffnet die Kommunikation mit genau dieser Auswahl.

Andere Sammelaktionen (Status ändern, Feld setzen, löschen) gibt es nicht. Das kann OpenVerein noch nicht.

### 1.7 Kündigung und Austritt

1. Mitglied öffnen → „Mitgliedschaft“ → „Kündigung erfassen“.
2. „Kündigung eingegangen am“ eintragen. OpenVerein schlägt „Austritt zum“ nach der Satzung vor und zeigt die Regel an.
3. Optional „Grund (optional)“, z. B. Umzug.
4. „Kündigung speichern“.

Die Regel stellst Du unter **Einstellungen → „Verein“ → „Mitgliedschaft“ → „Kündigungsfrist“** ein (Wochen und Zeitpunkt).

Den Austrittsgrund kannst Du jederzeit nachtragen oder ändern, auch bei importierten ehemaligen Mitgliedern: im Mitglied unter „Mitgliedschaft“ auf den Wert neben „Austrittsgrund“ klicken. Leeren entfernt ihn. Du findest sie in der Ansicht „Ehemalige“.

Ein Fehler? „Kündigung zurücknehmen“, solange der Status „Gekündigt“ ist.

Kündigt ein Mitglied im Portal, steht die Kündigung auf der **Übersicht** unter „Aus dem Mitgliederportal“. Dort „Bestätigen“ oder „Ablehnen“.

### 1.8 Dubletten

**Mitglieder → „Dubletten“**.

- Der Regler „Ab … % Übereinstimmung“ (60 bis 100) bestimmt, wie streng gesucht wird. Gleiche Angaben sind markiert.
- „Keine Dublette“: Das Paar taucht nicht mehr auf.
- „Nr. … archivieren“: Diese Person wird archiviert (Status „Ehemalig“, Grund „Dublette von Nr. …“). Die andere bleibt.

Archivieren geht nur, wenn die Person keine Rechnungen, Mandate, Spenden, Lastschriften, Auslagen oder Ähnliches hat. Dann archivierst Du die andere.

Daten zusammenführen (z. B. Telefonnummer der einen, Gruppen der anderen) kann OpenVerein noch nicht. Übertrag fehlende Angaben vorher von Hand.

### 1.9 Haushalte

**Mitglieder → „Haushalte“ → „Haushalt anlegen“**.

1. „Name“, z. B. Familie Becker.
2. Mit „Mitglied hinzufügen“ die Personen suchen und „wählen“.
3. Bei einer Person „zahlt“ markieren. Sie bekommt die gemeinsame Rechnung.
4. „Anlegen“.

Die zahlende Person verwaltet die Kinder auch im Portal (Abschnitt 8). Den „Familienrabatt“ und wie die Rechnung entsteht, erklärt [Kapitel 3](03-beitraege-und-rechnungen.md). Auflösen: Haushalt öffnen → „Haushalt auflösen …“.

Unter der Liste schlägt OpenVerein im Abschnitt „Mögliche Haushalte“ Gruppen vor, die per Lastschrift von demselben Konto zahlen — meist Familien. Was dort steht und was „Zusammenfassen“ und „Nicht zusammen“ tun, erklärt [Kapitel 3](03-beitraege-und-rechnungen.md).

### 1.10 Kontaktverlauf und Dateien

**Kontaktverlauf** (im Mitglied):

1. „Kontakt eintragen“.
2. „Art“: „Anruf“, „Treffen“, „Brief“, „E-Mail“, „Sonstiges“. „Datum“ und „Notiz“.
3. Optional eine „Datei (optional)“ aus den Dateien des Mitglieds.
4. „Nur für mich sichtbar“, wenn nur Du den Eintrag sehen sollst.
5. „Speichern“.

Löschen kann nur, wer den Eintrag geschrieben hat. Wer das Feld „Notiz“ nicht sehen darf, sieht auch den Kontaktverlauf nicht.

**Dateien** (im Mitglied): „Datei hinzufügen“. Gut für den unterschriebenen Antrag oder ein eingescanntes Mandat.

### 1.11 Bescheinigung und Listen

- **Mitgliedsbescheinigung:** Mitglied → „Mitgliedschaft“ → „Mitgliedsbescheinigung (PDF)“. Gibt es ab dem Eintrittsdatum.
- **Listen:** **Mitglieder → „Exportieren“**:
  - „Tabelle (CSV)“ für Excel
  - „Liste zum Drucken (PDF)“
  - „Kontakte (vCard)“ fürs Adressbuch

Exportiert wird genau die aktuelle Ansicht mit Suche und Filter. Felder, die Deine Rolle nicht sehen darf, fehlen.

### 1.12 Externe Kontakte

Unter „Kontakte“ pflegst Du Personen, Firmen und Vereine ohne Mitgliedschaft. Dafür brauchst Du vereinsweite Mitgliederdatenrechte einschließlich E-Mail, Telefon und Notizen.

1. Wähle „Kontakt anlegen“ und dann „Person“ oder „Firma oder Verein“.
2. Gib den Nachnamen oder den Namen der Firma ein. Für den Versand hinterlegst Du eine E-Mail-Adresse.
3. Unter „Tags“ kannst Du vorhandene Begriffe auswählen oder neue eingeben. Bestätige jeden Tag mit Enter oder dem Plus. Ein Kontakt kann beispielsweise gleichzeitig „Sponsor“ und „Technik“ sein.
4. Unter „Weitere Angaben“ kannst Du mehrere Ansprechpartner zeilenweise erfassen. Bei Bedarf öffnest Du „Abweichende Rechnungsanschrift“. Speichere mit „Anlegen“.

In der Liste kannst Du nach Tags und Status filtern. Markiere aktive Kontakte und wähle „E-Mail schreiben“, um sie gemeinsam anzuschreiben. Öffne einen Kontakt, um seine Rechnungen und E-Mails einzusehen. Für diese Funktionen brauchst Du die jeweiligen vereinsweiten Rechte. Inaktive und archivierte Kontakte behalten ihren Verlauf und werden bei der Empfängerauswahl ausgeblendet.

Über „Importieren, exportieren“ erhältst Du die gefilterte Liste als CSV. Nutze die Kopfzeile als Vorlage. Trenne mehrere Tags in der Spalte „Tags“ durch Kommas. Der Import legt bis zu 500 Kontakte pro Datei neu an und führt Dubletten nicht zusammen.

---

## 2. Gruppen, Abteilungen und Auswertungen

### 2.1 Gruppe anlegen

1. **Gruppen → „Gruppe anlegen“**.
2. „Name“, „Kürzel“, „Art“ („Abteilung“, „Gruppe“, „Vorstand“, „Mannschaft“), „Linienfarbe“.
3. „Nur für die Verwaltung sichtbar (erscheint nie im Mitgliederbereich)“ für interne Gruppen.
4. „Gruppe anlegen“.

In der Gruppe (Zeile anklicken) findest Du außerdem:

- „E-Mail an die Gruppe“
- „Archivieren“ / „Wiederherstellen“. Archivierte zeigt „Archivierte zeigen“.
- „Wechsel nach Alter“: z. B. „Mit 18 Jahren am Geburtstag wechseln nach“ Erwachsene. „Speichern“. Darunter stehen die Wechsel der nächsten 12 Monate.
- „Im Portal“: Portalfunktionen für diese Gruppe (Abschnitt 8.4).
- „Mitglieder am“: wer an einem Stichtag in der Gruppe war.
- „Führungszeugnis“: Haken bei „Alle in dieser Gruppe brauchen ein erweitertes Führungszeugnis“ (Abschnitt 10).

### 2.2 Zugehörigkeit mit Datum

Jede Gruppenzugehörigkeit hat ein Datum „ab“ und optional ein Ende. So bleibt sichtbar, wer wann in welcher Mannschaft war.

- **Hinzufügen:** Mitglied → „Gruppen“ → „Gruppe hinzufügen“ → „Gruppe“, „ab“ → „Hinzufügen“.
- **Beenden zu heute:** im Mitglied das kleine Symbol an der Gruppenlinie („Zugehörigkeit beenden“).
- **Beenden zu einem anderen Datum:** Mitglied in der Liste ankreuzen, Gruppe und „Stichtag“ wählen, „Gruppe beenden“ (1.6).

### 2.3 Auswertungen

**Mitglieder → „Auswertungen“**. Oben drei Reiter:

- **„Bestandserhebung“**: Mitglieder am 1. Januar nach Altersgruppe und Geschlecht, je Abteilung. Für die Meldung an Landessportbund und Fachverbände. Jahr wählen („Stichtag 1.1.…“), dann „CSV“. Fehlt ein Geburtsdatum, zählt die Person unter „o. Geb.“. Trag es nach. Für den BLSV (Bayern): „Meldestelle“ → „BLSV (Bayern)“ → „Excel (.xlsx)“. Dafür braucht jedes Mitglied am Stichtag mindestens eine Gruppe mit „BLSV-Spartennummer“ (Gruppen → Gruppe).
- **„Ehrungen“**: Vereinsjubiläen und runde Geburtstage eines Jahres. „E-Mail an alle …“ schreibt allen. Bei Jubiläen: „Ehrung eintragen“ → „Ehrung“, „Verliehen am“, „Beschluss (optional)“ → „Eintragen“. Geburtstage siehst Du nur mit dem Recht auf Geburtsdaten.
  Unter **Einstellungen → Aufnahme** kannst Du das **Mindestalter für Mitgliedschaftsjubiläen** festlegen (0 bis 120 ganze Jahre). Speichere das leere Feld, um die Grenze zu entfernen. Für natürliche Personen zählt der spätere Tag von Eintritt und Erreichen der Altersgrenze. Der 29. Februar fällt in anderen Jahren auf den 28. Februar. Bei einem Wiedereintritt zählt die neue Mitgliedschaft für sich. Juristische Personen ohne Geburtsdatum werden bei aktiver Grenze ebenfalls mit einem Hinweis ausgeschlossen. Bei aktiver Grenze brauchst Du für die Liste das Recht auf Geburtsdaten. Unter „Jubiläum nicht berechenbar“ findest Du Mitglieder mit fehlenden oder widersprüchlichen Daten. Aufnahme, automatische Glückwünsche und bereits eingetragene Ehrungen bleiben unverändert.
- **„Arbeitsstunden“**: Regel oben eintragen (Stunden pro Jahr, „Ersatzgeld“ je fehlender Stunde, Altersspanne) → „Speichern“. In der Tabelle „Stunden …“ → „Datum“, „Stunden“, „Wofür“ → „Eintragen“. Für ein abgelaufenes Jahr erstellt „Ersatzgeld abrechnen (…)“ die Rechnungen (Rechnungen siehe [Kapitel 3](03-beitraege-und-rechnungen.md)).

---

## 3. Online-Aufnahme

### 3.1 Formular einrichten

1. **Einstellungen → „Aufnahme“**.
2. Unter „Regeln“ → „Eintritt“ wählen, wann der Eintritt bei Aufnahme gilt: „zum 1. des Folgemonats“, „zum 1. des Antragsmonats“, „zum Tag des Antrags“ oder „zum Tag der Aufnahme“.
3. „Online-Mandate“: nur ankreuzen, wenn Eure Bank schriftlich zugestimmt hat. Sonst wartet ein Mandat aus dem Formular auf die Unterschrift auf Papier ([Kapitel 4](04-bank-und-sepa.md)).
4. Unter „Formulare“ → „Formular anlegen“.
5. Ausfüllen: „Titel“, „Adresse (Teil hinter /aufnahme/)“, „Einleitung“, „Gruppen zur Auswahl“, „Beiträge zur Auswahl“, „SEPA-Lastschrift anbieten (braucht eine Gläubiger-ID)“, „Einwilligung“ (Text), „Link zu den Datenschutzhinweisen“, „Websites, die das Formular einbetten dürfen“.
6. „Formular ist online“ ankreuzen → „Formular anlegen“.

Danach zeigt das Formular unter „Teilen“ einen QR-Code und einen Code-Schnipsel zum Einbetten. Einbetten klappt nur auf den eingetragenen Websites. Der Link lautet `https://<eure-adresse>/aufnahme/<adresse>`.

Jede Änderung am Einwilligungstext zählt als neue Version. So weißt Du später, wem welcher Text vorlag.

Das Formular fragt Name, Geburtsdatum, Kontakt und Anschrift ab. Unter 18 kommt „Erziehungsberechtigte Person“ dazu. Eigene Fragen oder eigene Felder im Formular kann OpenVerein noch nicht.

### 3.2 Anträge bearbeiten

Neue Anträge stehen auf der **Übersicht** als „neue Online-Anträge“. Klick darauf öffnet die Seite **Aufnahmeanträge** (Adresse `/antraege`).

Achtung: Im Menü gibt es keinen eigenen Punkt dafür. Ohne neue Anträge erreichst Du die Seite nur über die Adresse `/antraege`. Das ist etwas anderes als die Ansicht „Anträge“ in der Mitgliederliste (dort stehen von Hand erfasste Anträge).

Oben die Reiter „Neu“, „Angenommen“, „Abgelehnt“, „Spam“. Hinweise in der Liste: „minderjährig“, „vielleicht schon Mitglied“.

1. Antrag anklicken.
2. Daten prüfen: Gruppen, Beitrag, Lastschrift, Einwilligung.
3. Optional „Eintritt“ setzen. Leer heißt: nach der Vereinsregel.
4. „Aufnehmen“. OpenVerein legt Mitglied, Gruppen, Beitrag und Mandat in einem Schritt an. Steht „Trotzdem aufnehmen“ da, gibt es schon ein ähnliches Mitglied. Prüfe das vorher.
5. Oder „Ablehnen …“ → „Begründung (geht an die antragstellende Person)“ → „Ablehnen“.

Spam: Anträge ankreuzen → „… als Spam markieren“. Im Reiter „Spam“ holst Du sie mit „… zurückholen“ zurück.

Aufräumen passiert von selbst: Spam wird nach 30 Tagen gelöscht, abgelehnte Anträge nach sechs Monaten.

---

## 4. Termine

### 4.1 Kalender

Ohne Kalender kein Termin. **Termine → „Kalender“**:

1. Unter „Neuer Kalender“ den „Name“ (z. B. Training) und die „Linienfarbe“ eingeben.
2. „Sichtbar für“: Gruppen wählen. Nichts gewählt heißt: alle. Zugänge, die auf Gruppen begrenzt sind (z. B. Trainer:innen), sehen nur Kalender ihrer Gruppen.
3. „Kalender anlegen“.

Je Kalender:

- **„Abo-Link“**: ein Link für Google, Apple oder Outlook. Jeder mit dem Link sieht die Termine. „Neuer Abo-Link“ macht den alten ungültig.
- **„Anwesenheit …“** (mit Jahreszahl): CSV mit Mitgliedern mal Terminen vom 1. Januar bis heute, z. B. für Zuschussanträge.
- **„ICS importieren“**: Termine aus einer Kalenderdatei übernehmen, z. B. den Hallenplan. Schon übernommene Termine werden übersprungen.
- **„Öffentlich auf der Vereinswebsite zeigen (ohne Beschreibung und Teilnehmende)“** mit „Websites, die einbetten dürfen“. Geht nur bei Kalendern für alle.

Jedes Mitglied kann sich im Portal unter „Termine“ einen eigenen Abo-Link erzeugen (Abschnitt 8.2). Er zeigt die Termine, die für das Mitglied sichtbar sind, und gilt ohne Anmeldung weiter. Ein neuer Link, ein gesperrter Link oder eine geänderte E-Mail-Adresse macht den alten ungültig.

### 4.2 Termin anlegen

1. **Termine → „Termin anlegen“**.
2. „Titel“, „Kalender“, „Datum“, „Beginn“, „Ende“ oder „Ganztägig“, „Ort“.
3. „Wiederholen“: „Nicht wiederholen“, „Jede Woche“, „Alle zwei Wochen“, „Jeden Monat am gleichen Tag“. Bei Wochen „An diesen Tagen“ wählen. „Bis (optional)“ leer lassen heißt: Die Serie läuft weiter.
4. „Rückmeldungen einsammeln (Zu-/Absagen)“ ist vorgewählt. Ohne Haken ist es ein fester Termin ohne Zu- und Absage und ohne Teilnehmerliste; die Felder darunter entfallen. Mit Haken: „Höchstens Teilnehmende“, leer heißt unbegrenzt. Weitere Zusagen kommen auf die Warteliste.
5. „Teilnahmegebühr (optional)“, „Ermäßigt für Kinder (optional)“, „bis einschließlich Alter“. Mit Gebühr bekommt jede Zusage automatisch eine Rechnung ([Kapitel 3](03-beitraege-und-rechnungen.md)).
6. „Beschreibung“ → „Anlegen“.

Oben wechselst Du zwischen „Monat“ und „Liste“. „Geburtstage“ blendet Geburtstage ein.

Einen Termin änderst Du nachträglich: Termin anklicken → „Bearbeiten …“. Bei einer Serie wählst Du „Nur diesen Termin“, „Diesen und alle folgenden“ oder „Die ganze Serie“. Das Datum ändert sich nur bei einem einzelnen Termin; eine Serie behält ihre Tage, solange Du die Wiederholung nicht änderst.

### 4.3 Zusagen, Warteliste, Anwesenheit

Termin anklicken. Vor dem Beginn heißt der Abschnitt „Rückmeldungen“, ab Beginn „Anwesenheit“.

- **Vorher:** Unter „Rückmeldung für ein Mitglied eintragen“ den Namen suchen → „Zusage“. Je Person umschalten zwischen „Zusage“, „Vielleicht“, „Absage“.
- **Warteliste:** Ist der Termin voll, landet die nächste Zusage auf „Warteliste“. Sagt jemand ab, rückt die erste Person von der Warteliste automatisch nach. Das gilt nur vor Beginn.
- **Ab Beginn:** je Person „Anwesend“ oder „Nicht da“. Weitere Leute über „Anwesende hinzufügen“.
- **Ohne Netz in der Halle:** Termin öffnen, solange Du noch Verbindung hast. Was Du danach einträgst, wartet auf dem Gerät („Eintrag wartet“) und wird gesendet, sobald wieder Netz da ist. Browser offen lassen.

Rückmeldungen tragen Trainer:innen oder Vorstand ein. Mitglieder können im Portal unter „Termine“ auch selbst zu- oder absagen, mit Warteliste. Das gilt nur für kostenlose Termine mit Rückmeldung. Termine mit Teilnahmegebühr zeigt das Portal an, gebucht werden sie dort nicht (Abschnitt 8.2).

### 4.4 Absagen

Termin → „Termin absagen …“. Bei Serien: „Nur diesen“, „Diesen und alle folgenden“ oder „Die ganze Serie“. Rückmeldungen gehen dabei verloren.

---

## 5. E-Mails

### 5.1 E-Mail schreiben

**Kommunikation** (Reiter „E-Mails“):

1. Wähle unter „An“ zwischen „Alle aktuellen Mitglieder“, „Eine Gruppe“ und „Kontakte“. Kommst Du aus der Mitgliederliste, gibt es auch „Auswahl (…)“.
2. Darunter steht, wie viele die Mail bekommen und wie viele „ausgelassen“ werden (ohne Adresse, nicht mehr Mitglied, gesperrt). „anzeigen“ zeigt sie mit Grund.
3. „Art“:
   - „Vereinsmitteilung“: für alle, ohne Abmeldelink (z. B. Einladungen, Satzungsänderungen).
   - „Rundschreiben (abbestellbar)“: unten steht automatisch ein Abmeldelink.
4. „Betreff“ und „Text“. Platzhalter per Klick einfügen: `{{vorname}}`, `{{nachname}}`, `{{name}}`, `{{mitgliedsnummer}}`, `{{verein}}` und Deine eigenen Felder (`{{custom.…}}`).
5. Rechts die „Vorschau“ für die erste Person.
6. „An … senden“ → „Ja, senden“.

Anhänge kann OpenVerein bei Rundmails noch nicht. Leg die Datei in einen freigegebenen Ordner (Abschnitt 6) und verweise darauf.

**Ergänzende Briefe beim Senden:** Fehlt Mitgliedern die E-Mail-Adresse, siehst Du vor dem Versand einen Hinweis. Nach „Ja, senden“ erstellt OpenVerein für diese Mitglieder automatisch ein gemeinsames PDF mit Deiner Nachricht. Öffne es über „PDF ansehen“ oder lade es direkt herunter. „Ausblenden“ schließt nur den Hinweis. Unter „Gesendete E-Mails“ kannst Du die Nachricht öffnen und die Briefe mit aktuellen Anschriften und aktuellem Datum erneut erstellen. Bei früheren Nachrichten ohne gespeicherte Briefauswahl prüfe die rekonstruierte Auswahl vor dem Druck. Bei einem Fehler kannst Du „Nur PDF erneut erstellen“ wählen. Die E-Mail wird dabei kein zweites Mal verschickt.

Mitglieder ohne vollständige Postanschrift oder mit „Keine Post“ erhalten keinen Brief. Auch doppelte oder gesperrte E-Mail-Adressen lösen keinen automatischen Brief aus. Hat niemand eine E-Mail-Adresse, nutze den manuellen Export.

**Brief als PDF:** Wähle vor dem Senden „Brief als PDF“. Die Vorschau zeigt Dir, wer einen Brief bekommen kann, auch ohne E-Mail-Adresse. Mitglieder ohne vollständige Anschrift oder mit „Keine Post“ werden ausgelassen. Prüfe auch die Absenderanschrift in den Vereinseinstellungen.

Unter „Vorschau für“ wechselst Du zwischen den Mitgliedern. Die Anrede schreibst Du mit Platzhaltern wie `Hallo {{vorname}},` direkt im Text. Der Brief übernimmt die Textfassung einschließlich Links. Lade den angezeigten Einzelbrief oder alle Briefe als eine PDF-Datei herunter. Drucke den Stapel einseitig in Originalgröße auf A4. Jeder Brief beginnt auf einer neuen Seite. Dein Entwurf bleibt für den E-Mail-Versand erhalten.

### 5.2 Vorlagen

- **Eigene Vorlage:** Text schreiben → „Als Vorlage speichern“ → Name → „Speichern“. Beim nächsten Mal „Vorlage“ → „Vorlage laden …“.
- **Texte, die OpenVerein selbst verschickt** (Rechnungen, Mahnungen, Einladungen, Glückwünsche): **Einstellungen → „E-Mail“ → „Texte“ → „Bearbeiten“**. „Auf Standard zurücksetzen“ holt den Originaltext zurück.

**Text nur für manche Personen (Bedingung):** Ein Textblock kann davon abhängen, was die Person im Mitgliederportal darf. Im Editor: „Bedingung einfügen …“ → die Funktion wählen, z. B. „Im Portal: Bankverbindung ändern“. Es erscheint ein Gerüst:

```
{{#wenn portal_bank}}
Text, wenn es zutrifft.
{{#sonst}}
Text, wenn es nicht zutrifft.
{{/wenn}}
```

- Der Text vor `{{#sonst}}` geht nur an Personen, auf die es zutrifft, der Text danach an alle anderen. `{{#sonst}}` ist freiwillig. Lass den Teil leer oder lösch ihn, wenn sonst nichts erscheinen soll.
- In beiden Teilen kannst Du Platzhalter nutzen, z. B. `{{portal}}` für den Anmeldelink.
- Setz die drei Marken jeweils in eine eigene Zeile oder einen eigenen Absatz. Dann bleibt keine Leerzeile zurück.
- Bedingungen lassen sich nicht verschachteln. Im Betreff gehen sie nicht. Fehler lehnt „Speichern“ mit einer Meldung ab.
- Geprüft wird nur die Person, die die Mail bekommt, nach ihrer E-Mail-Adresse. Es zählen die Schalter unter „Portal“ und die Regeln ihrer Gruppen. Gehört die Adresse keinem Mitglied (z. B. bei einer Einladung), gilt der Sonst-Teil. Die „Vorschau“ zeigt, was die gewählte Person bekäme.

| Bedingung | trifft zu, wenn die Person … |
|---|---|
| `portal` | sich im Portal anmelden kann |
| `portal_daten` | dort „Eigene Daten ändern“ darf |
| `portal_profil` | „Profil pflegen“ darf |
| `portal_bank` | „Bankverbindung ändern“ darf |
| `portal_rechnungen` | „Rechnungen ansehen“ darf |
| `portal_mandat` | „Lastschriftmandat anzeigen“ darf |
| `portal_dokumente` | „Dokumente ansehen“ darf |
| `portal_auslagen` | „Auslagen einreichen“ darf |
| `portal_termine` | „Termine ansehen“ darf |
| `portal_agenten` | „Agenten-Tokens“ nutzen darf |
| `portal_kuendigen` | „Kündigen“ darf |
| `portal_kontakt` | „Kontakt zum Verein anzeigen“ darf |
| `portal_verzeichnis` | das „Mitgliederverzeichnis“ sehen darf |

Die mitgelieferten Texte „SEPA-Mandat mitteilen“ und „Vorabankündigung“ weisen so auf die Änderung im Portal hin. Hast Du den Text schon geändert, bleibt er, wie er ist. Mit „Auf Standard zurücksetzen“ holst Du die neue Fassung.

Glückwünsche schaltest Du unter **Einstellungen → „Verein“ → „Mitgliedschaft“ → „Glückwünsche“** ein: Geburtstag („zu runden Geburtstagen“ oder „zu jedem Geburtstag“) und „zu Vereinsjubiläen“.

### 5.3 Zustellung prüfen

Unter „Gesendet“ steht jede Mail mit „Zugestellt“-Zahl. Mail anklicken → „Zustellung“ je Person:

„Wartet“, „Wird gesendet“, „Zugestellt an den Mailserver“, „Fehlgeschlagen“, „Unzustellbar“, „Ausgelassen“.

Kam eine Mail zurück, obwohl „zugestellt“ dasteht: „kam zurück?“ → „Ja“. Die Adresse wird gesperrt.

Gesperrte Adressen gibst Du frei unter **Einstellungen → „E-Mail“ → „Gesperrte Adressen“** → „Freigeben“. Abmeldungen vom Rundschreiben bleiben bestehen.

Steht oben rot „Der Versand ist angehalten …“, hat der Mailserver die Anmeldung abgelehnt. Fehler beheben, dann **Einstellungen → „E-Mail“ → „Versand fortsetzen“**. Mit „Test-E-Mail an mich“ prüfst Du die Einstellungen.

Im Mitglied zeigt der Abschnitt „E-Mails“ die letzten Mails an diese Person.

---

## 6. Dokumente und Inventar

### 6.1 Ordner und Zugriff

**Dokumente**:

1. „Ordner anlegen“ → „Name“.
2. „Nur für diese Gruppen“: Gruppen ankreuzen. Nichts gewählt heißt: alle mit Zugang zu Dokumenten (bei Unterordnern: wie der übergeordnete Ordner).
3. „Im Mitgliederportal für alle Mitglieder zeigen“, wenn Mitglieder die Dateien sehen sollen.
4. „Ordner anlegen“.

Später änderst Du das im Ordner über „Zugriff“ (mit Schloss, wenn beschränkt).

Wichtig: „Nur für diese Gruppen“ gilt für Zugänge in der Verwaltung. Die Portal-Freigabe gilt immer für **alle** Mitglieder, auch wenn der Ordner auf eine Gruppe beschränkt ist. Die Portal-Freigabe gilt nur für den Ordner selbst, nicht für seine Unterordner.

### 6.2 Dateien

- **Hochladen:** „Hochladen“ oder Dateien ins Fenster ziehen. Bis 20 MB je Datei.
- **Datei anklicken:** „Herunterladen“, „Ansehen“, „Neue Fassung“. Ältere Fassungen stehen unter „Fassungen“.
- **„Aufbewahrung“:** „Dokument“, „Beleg (8 Jahre aufbewahren)“, „Vorübergehend (7 Tage)“.
- **„Löschsperre“:** verhindert das Löschen.
- **„Löschen“** geht nicht bei Löschsperre oder laufender Aufbewahrungsfrist.

### 6.3 Inventar

**Dokumente → Reiter „Inventar“**:

1. „Gegenstand anlegen“ → „Bezeichnung“, „Kategorie“, „Anzahl“, „Ort“, „Inventarnummer (optional)“, „Notiz (optional)“ → „Anlegen“.
2. Ausleihen: „Ausleihen …“ → Mitglied suchen → „wählen“ → „Anzahl“, „Ausgeliehen am“, „Zurück bis (optional)“ → „Ausleihen“.
3. Rückgabe: in der Zeile „Zurück“.

Einen Gegenstand nachträglich ändern kann OpenVerein in der Oberfläche noch nicht.

---

## 7. Umfragen, Aufgaben, Versammlungen, Profile

### 7.1 Umfragen

**Kommunikation → Reiter „Umfragen“**:

1. „Frage“, „Antworten“ (mit „Antwort hinzufügen“), optional „Mehrere Antworten erlaubt“.
2. „Läuft bis“ und „Wer antwortet“ („Alle aktuellen Mitglieder“ oder eine Gruppe).
3. „Umfrage starten“.

Mitglieder antworten im Portal auf der Startseite. Eine Antwort je Mitgliedschaft. Die Ergebnisse sehen Mitglieder erst nach dem Ende. Vorzeitig schließen: „Jetzt beenden“.

Die Mitglieder bekommen keine E-Mail zur Umfrage. Schreib selbst eine (Abschnitt 5) mit Hinweis aufs Portal.

### 7.2 Aufgaben

**Aufgaben** (im Menü):

1. „Aufgabe“, „Zuständig“, „Bis (optional)“, „Notiz (optional)“.
2. „Aufgabe anlegen“. Die zuständige Person bekommt eine E-Mail, wenn Du es nicht selbst bist.
3. Erledigt: Kästchen vor der Aufgabe ankreuzen.

Ansichten: „Offen“, „Meine“, „Erledigt“. Deine Aufgaben stehen auch auf der Übersicht. Zuständig sein können nur Personen mit Zugang zur Verwaltung, nicht Mitglieder im Portal.

**Aufgabe an eine Gruppe, zum Beispiel den Vorstand:** Bei „Zuständig“ stehen unter „Gruppen“ auch Deine Vereinsgruppen. Zuständig sind dann alle, die zur Gruppe gehören und einen Zugang zur Verwaltung haben. Die Verbindung läuft über die E-Mail-Adresse: Die Adresse des Zugangs muss dieselbe sein wie die im Mitgliedsdatensatz. Hinter dem Gruppennamen steht, wie viele Zugänge das sind. Eine Gruppe ohne Zugang kannst Du nicht wählen.

Alle Zuständigen sehen die Aufgabe unter „Meine“, bekommen eine E-Mail (außer Du selbst) und dürfen sie ändern und abhaken. Abgehakt gilt sie für die ganze Gruppe. Wer später in die Gruppe kommt, sieht sie ab dann; wer die Gruppe verlässt, nicht mehr. Teilen sich zwei Personen eine E-Mail-Adresse, zählen beide.

Aufgaben umbenennen oder neu zuweisen kann die Oberfläche noch nicht. Löschen und neu anlegen.

### 7.3 Versammlungen und Protokoll

**Versammlungen → „Versammlung anlegen“**:

1. „Mitgliederversammlung“ oder „Vorstandssitzung“. Bei der Sitzung „Eingeladen wird“: eine Gruppe.
2. „Titel“, „Datum“, „Beginn“, „Ort“.
3. „Einladungsfrist laut Satzung (Tage)“. OpenVerein rechnet aus, bis wann eingeladen werden muss.
4. „Tagesordnung“: Punkte sind vorbelegt. Ändern, „Punkt hinzufügen“, mit den Pfeilen verschieben, mit dem Papierkorb entfernen, bei Beschlüssen „Abstimmung“ ankreuzen.
5. „Anlegen“.

In der Versammlung:

1. **„Einladung“** → „Einladung verschicken“. Die Mail geht mit Tagesordnung an alle aktuellen Mitglieder (bzw. die Gruppe). Wer keine E-Mail hat, steht unter „Per Brief einladen“.
2. **„Tagesordnung“**: je Punkt „Ja“, „Nein“, „Enthaltung“ und Beschluss oder Notiz → „Speichern“.
3. **„Anwesenheit“**: Mitglieder suchen, ankreuzen → „Anwesenheit speichern“.
4. **„Abschluss“**: „Versammlungsleitung“, „Protokoll“ (wer protokolliert) → „Versammlung abschließen“. Danach ist alles unveränderlich.
5. **„Protokoll (PDF)“** oben. Vor dem Abschluss ist es ein Entwurf.

**Tagesordnung nachträglich ändern:** Bis zum Abschluss geht das über „Tagesordnung ändern“. Ist die Einladung schon verschickt, bestätigst Du, dass Du trotzdem änderst und Eure Satzung das erlaubt. OpenVerein informiert die Eingeladenen nicht über die Änderung, das machst Du selbst (zum Beispiel unter **Kommunikation**). Einen Punkt mit eingetragenem Ergebnis kannst Du erst entfernen, wenn Du seine Felder geleert hast.

Titel, Datum oder Ort nach dem Anlegen ändern geht in der Oberfläche noch nicht (die API erlaubt es bis zur Einladung). Prüf die Angaben vor „Anlegen“.

### 7.4 Öffentliche Profile

Mitglieder können im Portal ein Profil für die Vereinswebsite schreiben (z. B. für eine Mitgliederliste mit Foto).

1. **Einstellungen → „Profile“**: Profilarten anlegen („Art hinzufügen“, „Bezeichnung“) → „Speichern“. Ohne Profilart ist kein Profil öffentlich.
2. Mitglieder schreiben ihr Profil im Portal unter „Profil“ und wählen eine Art.
3. **Mitglieder → „Profile“** → Reiter „Warten auf Freigabe“. Profil öffnen → „Diese Fassung freigeben“. Ändert das Mitglied danach etwas, muss es neu freigegeben werden.
4. Zurücknehmen: „Freigabe zurücknehmen“.

Ein Foto ist nur öffentlich, wenn das Mitglied in „Fotos auf Website und in sozialen Medien“ eingewilligt hat (Abschnitt 9.1).

Die Website holt freigegebene Profile über die Schnittstelle `/api/v1/public/profiles`. Einen fertigen Baustein zum Einbetten gibt es noch nicht; dafür braucht es jemanden, der die Website technisch betreut.

---

## 8. Mitgliederportal

### 8.1 So kommen Mitglieder hinein

Das Portal liegt unter `https://<eure-adresse>/portal`. Ein Passwort gibt es nicht.

1. Mitglied gibt die E-Mail-Adresse ein, die der Verein hat → „Code schicken“.
2. Es kommt ein sechsstelliger Code per Mail. Er gilt 10 Minuten.
3. Code eingeben → „Anmelden“.

Voraussetzung: Die E-Mail-Adresse steht im Mitglied, und der Status ist „Künftig“, „Aktiv“ oder „Gekündigt“. Eltern, die in einem Haushalt zahlen, melden sich mit ihrer Adresse an und sehen die Kinder.

Verschicke den Link selbst, z. B. per Rundmail (Abschnitt 5). Eine automatische Einladung ins Portal gibt es nicht.

**Kommt der Code nicht an** (Spam-Ordner geprüft?): Ein Admin öffnet das Mitglied → „Mitgliedschaft“ → „Portal-Code ausgeben“. Der Code ist einmal sichtbar und 24 Stunden gültig. Das Mitglied meldet sich damit unter `/portal` mit seiner Adresse an. Den Knopf sehen nur Admins; OpenVerein fragt vorher den zweiten Faktor ab.

### 8.2 Was Mitglieder im Portal tun

| Bereich | Inhalt |
|---|---|
| „Übersicht“ | Mitgliedschaft, Gruppen, Adresse, offene Rechnungen, Umfragen, Kontakt-Adresse des Vereins |
| „Daten ändern“ | Name, E-Mail, Telefon, Anschrift, Bankverbindung |
| „Profil“ | Öffentliches Profil (7.4) |
| „Mitgliedsbescheinigung“ | PDF |
| „Kündigen …“ | Kündigung zum frühesten Termin laut Satzung |
| „Rechnungen“ | PDF und GiroCode zum Bezahlen ([Kapitel 3](03-beitraege-und-rechnungen.md)) |
| „Termine“ | Die Termine der Kalender, die für das Mitglied sichtbar sind (nach Gruppen). Zu- oder Absage bei kostenlosen Terminen mit Rückmeldung (Abschnitt 4.3), eigener Kalender-Abo-Link (Abschnitt 4.1) |
| „Dokumente“ | Freigegebene Ordner und eigene Zuwendungsbestätigungen |
| „Auslagen“ | Beleg einreichen zur Erstattung ([Kapitel 3](03-beitraege-und-rechnungen.md)) |
| „Agenten“ | Zugang für KI-Assistenten, die für das Mitglied nachsehen |

Gruppenlisten gibt es im Portal noch nicht.

### 8.3 Änderungen aus dem Portal prüfen

Die Telefonnummer gilt sofort. Alles andere prüft der Verein.

Auf der **Übersicht** stehen die Wünsche unter „Aus dem Mitgliederportal“:

- „Übernehmen“ (bei Daten) oder „Bestätigen“ (bei Kündigungen)
- „Ablehnen“ → „Begründung für das Mitglied“ → „Ablehnen und mitteilen“

Eine neue IBAN führt zu einer Mandatsänderung ([Kapitel 4](04-bank-und-sepa.md)). Gehört das Konto jemand anderem, braucht es ein neues unterschriebenes Mandat.

### 8.4 Funktionen ein- und ausschalten

**Einstellungen → „Verein“ → Abschnitt „Mitgliederportal“**. Ankreuzen, was Mitglieder dürfen:

- „Eigene Daten ändern“
- „Bankverbindung ändern“
- „Rechnungen ansehen“
- „Termine ansehen“ (vorgewählt; ohne Haken fehlen im Portal der Reiter „Termine“ und die Zu- und Absage)
- „Lastschriftmandat anzeigen“
- „Kündigen“
- „Kontakt zum Verein anzeigen“

Pro Gruppe abweichend: **Gruppen → Gruppe → „Im Portal“** → je Punkt „wie im Verein“, „erlauben“ oder „verbieten“. Ein Verbot geht vor.

Gut zu wissen:

- Ohne „Eigene Daten ändern“ fehlt auch der Knopf „Profil“.
- Eigene Felder zeigt das Portal nur, wenn sie für Mitglieder sichtbar geschaltet sind. Diesen Schalter gibt es nur über die API, nicht unter Einstellungen → „Felder“.
- Gruppen mit „Nur für die Verwaltung“ erscheinen nie im Portal.

---

## 9. Datenschutz

### 9.1 Einwilligungen

Mitglied → „Datenschutz“ → „Einwilligung erfassen“:

1. „Wofür“: „Newsletter per E-Mail“, „Fotos auf Website und in sozialen Medien“, „Kontaktdaten in der Mannschaftsliste“, „Sonstiges“ (mit „Beschreibung“).
2. „Erteilt“: „Online-Antrag“, „Mitgliederbereich“, „Auf Papier“, „Mündlich, vom Vorstand erfasst“.
3. Optional „Fassung des Textes (optional)“, z. B. Aufnahmeantrag 2026.
4. „Erfassen“.

Widerruf: „Widerrufen“ neben der Einwilligung. Der Widerruf der Newsletter-Einwilligung meldet die Adresse vom Rundschreiben ab. Die Einwilligung aus dem Online-Antrag speichert OpenVerein von selbst.

Den Abschnitt „Datenschutz“ sehen nur Zugänge für den ganzen Verein, nicht auf Gruppen begrenzte.

### 9.2 Auskunft (Art. 15 DSGVO)

Mitglied → „Datenschutz“ → „Auskunft (Art. 15)“. Du bekommst eine ZIP-Datei mit `daten.json` und `auskunft.pdf`. Der Abruf wird protokolliert. Nur Admins sehen den Knopf.

### 9.3 Anonymisieren (Löschen)

Mitglied → „Datenschutz“ → „Anonymisieren …“.

Erst prüft OpenVerein, was noch im Weg steht, zum Beispiel:

- Mitgliedschaft noch nicht beendet (Status muss „Ehemalig“ oder „Abgelehnt“ sein)
- offene Rechnungen oder Entwürfe
- SEPA-Mandat, das noch 14 Monate nach dem letzten Einzug aufbewahrt werden muss
- zahlende Person eines Haushalts
- Spenden ohne Bestätigung
- Löschsperre

Ist alles erledigt: „Endgültig anonymisieren“. Name, Anschrift, Kontaktdaten, Notizen, Einwilligungen und löschbare Dateien sind dann weg. Rechnungen, Bestätigungen und Buchungen behalten ihre Angaben bis zum Ende ihrer Aufbewahrungsfrist. Rückgängig machen geht nicht.

**Löschsperre:** „Löschsperre …“ → „Grund der Löschsperre“ (z. B. laufender Rechtsstreit) → „Sperre setzen“. Aufheben mit „Löschsperre aufheben“.

### 9.4 Aufbewahrung und fällige Löschungen

**Einstellungen → „Datenschutz“**:

- „Aufbewahrung“: was wie lange aufbewahrt wird, mit Grundlage. Fristen laufen ab dem Ende des Kalenderjahres.
- „Zur Löschung fällig“: Ehemalige, deren Austritt länger als die „Löschfrist nach Austritt“ (in Monaten, hier einstellbar) zurückliegt. Je Zeile „Anonymisieren“.

Gelöscht wird nur, wenn Du klickst. Automatisch löscht OpenVerein keine Mitglieder.

Alles zu Rollen, Gesamtexport und Protokoll steht in [Kapitel 1](01-erste-schritte.md).

---

## 10. Führungszeugnisse

Wer im Verein mit Kindern und Jugendlichen arbeitet, legt ein **erweitertes Führungszeugnis** vor. Der Verein muss hineinsehen und darf sich merken, dass er es getan hat — aber fast nichts davon speichern (§ 72a SGB VIII).

**Das speichert OpenVerein:** dass und wann Du eingesehen hast, wer eingesehen hat, ob ein Eintrag nach § 72a vorlag, und wann das nächste fällig ist. **Nie** eine Kopie, einen Scan oder den Inhalt des Zeugnisses. Das Formular sagt es auch so.

### 10.1 Festlegen, wer eines braucht

Die Pflicht hängt an der **Gruppe**, nicht an der Person:

1. **Gruppen** → Gruppe anklicken → Abschnitt „Führungszeugnis“.
2. Haken bei „Alle in dieser Gruppe brauchen ein erweitertes Führungszeugnis“.

Damit gilt jede Person als pflichtig, solange eines ihrer Mitglieder eine laufende Zugehörigkeit in einer solchen, nicht archivierten Gruppe hat. Nimmst Du den Haken wieder weg oder archivierst die Gruppe, zählt sie nicht mehr.

Leg dafür am besten eigene Gruppen an („Übungsleitung Jugend“, „Betreuung Zeltlager“) statt ganze Mannschaften zu markieren — sonst brauchen auch die Kinder selbst eines.

### 10.2 Eine Einsicht festhalten

Entweder über **Führungszeugnisse** → Zeile anklicken, oder direkt im Mitglied → Abschnitt „Führungszeugnis“ → „Einsicht festhalten“:

| Feld | Hinweis |
|---|---|
| „Eingesehen am“ | Vorbelegt mit heute. Nicht in der Zukunft. |
| „Ausgestellt am“ | Das Datum auf dem Zeugnis. Darf nicht nach der Einsicht liegen. |
| „Eingesehen von“ | Dein Name oder der Name der einsehenden Person. Pflichtfeld. |
| „Eintrag nach § 72a SGB VIII?“ | „Kein Eintrag“ oder „Eintrag vorhanden“. |
| „Wieder fällig am (optional)“ | Leer lassen: Ausstellungsdatum plus die eingestellte Gültigkeit. |
| „Notiz (optional)“ | Z. B. „Nachweis per Unbedenklichkeitsbescheinigung“. Steht nicht im Protokoll. |

Dann „Einsicht speichern“. Frühere Einsichten stehen darüber als Verlauf, jede mit „löschen“.

**Gültigkeitsdauer:** Führungszeugnisse → Reiter „Einstellungen“ → „Gültigkeit“, einstellbar von 1 bis 10 Jahren, Vorgabe 5. Die Einstellung gilt für **neue** Einsichten; schon erfasste behalten ihr Fälligkeitsdatum.

### 10.3 Das Bestätigungsschreiben

Ein erweitertes Führungszeugnis bekommt man nicht einfach so: Die Behörde stellt es nur aus, wenn die anfordernde Stelle **schriftlich bestätigt**, dass die Voraussetzungen vorliegen (§ 30a Abs. 2 BZRG). Und kostenlos ist es nur, wenn das Schreiben die ehrenamtliche Tätigkeit für einen gemeinnützigen Verein belegt — dann wird die Gebühr von 13 € gar nicht erst erhoben (Vorbemerkung 1.1.3 des Kostenverzeichnisses, Anlage zu § 4 Abs. 1 JVKostG). OpenVerein schreibt beides in **ein** Blatt.

**Für eine Person:** Mitglied → Abschnitt „Führungszeugnis“ → „Bestätigungsschreiben“. Trag die **Tätigkeit** ein — vorbelegt aus den Gruppen, die ein Zeugnis verlangen. Schreib sie so, wie die Behörde sie lesen soll („Übungsleitung Kinderturnen“), nicht als Euer Gruppenkürzel. Dann „Schreiben erstellen“; das PDF lädt sofort herunter.

Den Knopf gibt es nur bei Personen, die in einer Gruppe mit Pflicht sind — bei allen anderen wüsste OpenVerein nicht, welche Tätigkeit es hinschreiben soll. Aus der Liste heraus geht es trotzdem, wenn Du die Tätigkeit selbst eintippst (gleich unten).

**Für viele auf einmal:** Führungszeugnisse → nach „Fehlt“ filtern → die Personen anhaken (das Kästchen in der Kopfzeile nimmt alle sichtbaren) → „Bestätigungsschreiben“. Im Dialog stehen zwei Angaben und zwei Wege:

- **Tätigkeit.** Lässt Du das Feld leer, nennt jedes Schreiben die Gruppen, die bei *dieser* Person ein Zeugnis verlangen. Schreibst Du etwas hinein, gilt derselbe Wortlaut für alle. Hast Du jemanden angehakt, der in keiner solchen Gruppe ist, lässt sich nichts ableiten — dann verlangt der Dialog einen Wortlaut, statt stillschweigend etwas zu behaupten.
- **Unterschrift.** Der Haken „Hinterlegte Unterschrift einsetzen“ ist vorbelegt mit dem, was unter „Einstellungen“ steht, und für diesen Stapel abwählbar.
- **„PDF erzeugen“** legt alle Briefe in ein PDF, nach Postleitzahl sortiert und auf gerade Seitenzahlen aufgefüllt, damit im Duplexdruck jeder Brief auf einer Vorderseite beginnt.
- **„Per E-Mail schicken“** schickt jeder Person ihr eigenes Schreiben als Anhang. Wer Briefe bevorzugt, keine E-Mail-Adresse hat oder als unzustellbar vermerkt ist, wird Dir danach mit Namen und Grund aufgezählt — für die nimmst Du denselben Dialog und drückst „PDF erzeugen“.

Nach dem Erzeugen ist die Auswahl leer, damit ein zweiter Klick nicht dieselben Briefe noch einmal auswirft. Beim Versand verhindert das zusätzlich eine Sperre: zwei Klicks hintereinander schicken einmal, und was schon in der Warteschlange steht, wird gemeldet statt doppelt verschickt.

**Was drin steht:** Briefkopf des Vereins, die Person im Anschriftenfeld (passt in einen Fensterumschlag), Name, Geburtsdatum und Anschrift, die Tätigkeit, die Aufforderung nach § 30a Abs. 2 BZRG, der Satz zur Gemeinnützigkeit aus Eurem Freistellungs- oder Feststellungsbescheid (Einstellungen → Spenden) und die Bitte um Gebührenfreiheit. Unten links Ort und Datum, rechts eine breite Zeile „Unterschrift(en) des Vorstands, ggf. mit Vereinsstempel“ — breit genug für zwei, wo Eure Satzung zwei zeichnen lässt.

**Ohne Geburtsdatum geht es nicht.** Fehlt es beim Mitglied, lehnt OpenVerein ab und sagt es Dir — die Meldebehörde braucht es, um zwei gleiche Namen auseinanderzuhalten.

**Den Text und die Vorgaben ändern:** Führungszeugnisse → Reiter „Einstellungen“. Dort stehen die Gültigkeitsdauer, eine Vorgabe für die Tätigkeit, der Unterschrift-Schalter und der Text des Schreibens. Die Vorgaben greifen jedes Mal, lassen sich im Dialog aber übergehen. Manche Jugendämter geben in ihrer Vereinbarung eine eigene Formulierung vor; dann schreib sie hier hinein. Platzhalter wie `{{name}}` oder `{{taetigkeit}}` werden beim Erzeugen ersetzt; unbekannte bleiben stehen, damit Du den Tippfehler siehst. Fehlt die Aufforderung nach § 30a Abs. 2 BZRG oder der Hinweis auf die Vorbemerkung 1.1.3, warnt die Seite — sie hindert Dich aber nicht, denn der Verein entscheidet, was er schreibt. „Auf Standard zurücksetzen“ holt den mitgelieferten Text zurück. Den **Text** darf nur ändern, wer auch die Vereinseinstellungen bearbeiten darf — das Schreiben geht mit Briefkopf und Unterschrift des Vereins hinaus. Gültigkeit, Tätigkeit und Unterschrift-Schalter genügen die Rechte für Führungszeugnisse.

Briefkopf, Anschriftenfeld, Datum, Überschrift und die Unterschriftenzeilen stehen fest; änderbar ist der Fließtext dazwischen.

**In der Fußzeile** stehen Anschrift, Vereinsregister, Telefon und E-Mail des Vereins — aus Einstellungen → Verein. Vorgeschrieben ist das nicht: § 30a Abs. 2 BZRG verlangt überhaupt keine Form, und die Pflichtangaben für Geschäftsbriefe binden Kapitalgesellschaften, nicht einen Verein. Die Meldebehörde muss aber glauben, dass es Euch gibt, und genau daran prüft sie es. Was Ihr nicht ausgefüllt habt, bleibt weg.

**Unterschrift hinterlegen:** Einstellungen → Verein → „Unterschrift“. Entweder ein Bild hochladen — am besten auf weißes Papier unterschreiben und abfotografieren — oder mit „Zeichnen“ direkt auf dem Bildschirm unterschreiben, mit Maus, Finger oder Stift. OpenVerein druckt sie dann auf die Unterschriftenzeile. Verzichten kannst Du jedes Mal: der Haken „Hinterlegte Unterschrift einsetzen“ steht beim einzelnen Schreiben wie beim Stapel und lässt die Zeile frei, wenn Du lieber selbst unterschreibst. Was voreingestellt ist, legst Du unter „Einstellungen“ fest.

Die hinterlegte Unterschrift ist nicht öffentlich abrufbar: nur wer im Verein die Einstellungen sehen darf, bekommt das Bild zu Gesicht. Zum Ändern einfach ein neues Bild hochladen, zum Löschen „Unterschrift entfernen“.

**Reicht eine gedruckte Unterschrift?** Für dieses Schreiben schreibt das Gesetz überhaupt keine Form vor: § 30a Abs. 2 BZRG verlangt nur eine „schriftliche Aufforderung“. In der Praxis wollen Meldebehörden trotzdem etwas sehen, das nach Verein aussieht — Briefkopf, Unterschrift, oft einen Stempel. Fragt im Zweifel bei der Behörde nach, bei der Eure Leute das Zeugnis beantragen. Für den Antrag über [fuehrungszeugnis.bund.de](https://www.fuehrungszeugnis.bund.de/) wird das Schreiben hochgeladen; eine eingescannte oder gedruckte Unterschrift ist dort das Übliche.

**Gespeichert wird kein Schreiben** — auch beim Versand nicht. An der Nachricht hängt nur, was Du getippt hast; das PDF entsteht erst beim Verschicken und trägt deshalb das Datum, an dem es rausgeht. Eine buchstabengleiche Kopie habt Ihr später also nicht, aufheben muss sie aber auch niemand: § 72a SGB VIII verlangt die Dokumentation der **Einsicht**, nicht die des Schreibens.

**Ein Unterschied zwischen Drucken und Verschicken:** Beim Drucken steht im Protokoll nur, dass Schreiben erzeugt wurden und wie viele — nie für wen. Beim Versand legt OpenVerein dagegen im Kommunikationsprotokoll je Empfänger einen Eintrag an, so wie bei jeder anderen E-Mail auch; wer angeschrieben wurde, ist dort also namentlich zu sehen. Das Schreiben selbst sagt weiterhin nichts über ein Zeugnis aus, sondern nur über die Tätigkeit.

### 10.4 Die Liste

**Menü → Führungszeugnisse.** Die Seite hat zwei Reiter: „Liste“ und „Einstellungen“. In der Liste stehen Name, Status, „Nötig in“ (die Gruppen, aus denen die Pflicht kommt), „Eingesehen“ und „Fällig“, davor ein Kästchen zum Anhaken. Darüber filterst Du nach Status, jeder mit seiner Anzahl:

| Status | Bedeutung |
|---|---|
| „Fehlt“ | Die Person braucht eines, es liegt keine Einsicht vor. |
| „Abgelaufen“ | Das Fälligkeitsdatum ist vorbei. |
| „Eintrag vorhanden“ | Bei der letzten Einsicht lag ein Eintrag nach § 72a vor. **Diese Personen dürfen nicht mit Kindern und Jugendlichen arbeiten.** |
| „Bald fällig“ | Wird in den nächsten drei Monaten fällig. |
| „Gültig“ | Alles in Ordnung. |

Die Übersicht zeigt unter „Jetzt dran“ eine Zeile, sobald etwas fehlt, abgelaufen ist oder bald fällig wird, und eine eigene für Einträge nach § 72a. Diese Zeilen sehen nur Zugänge, die „Führungszeugnisse“ für den ganzen Verein lesen dürfen.

### 10.5 Rechte

Dafür gibt es das eigene Recht **„Führungszeugnisse“** (Modul `proofs`). Nur die eingebaute Rolle „Admin“ hat es; alle anderen bekommen es erst über eine eigene Rolle (Abschnitt 10.6 in [Kapitel 1](01-erste-schritte.md)) — zum Beispiel eine Jugendwartin, beschränkt auf die Jugendgruppen. Ohne dieses Recht ist der Menüpunkt nicht da, und im Mitglied erscheint weder der Abschnitt noch ein Hinweis.

Im Änderungsprotokoll erscheinen Führungszeugnis-Ereignisse nur für Zugänge, die „Führungszeugnisse“ für den **ganzen Verein** lesen dürfen.

### 10.6 Löschen

OpenVerein löscht die Einsichten von selbst, wenn die Pflicht wegfällt: drei Monate nach dem Ende der letzten Zugehörigkeit in einer pflichtigen Gruppe (bzw. nach der Einsicht, wenn das später ist). Das läuft mit den stündlichen Aufgaben und steht im Protokoll — ohne Werte und ohne die Person zu nennen.

Beim Anonymisieren einer Person (Abschnitt 9.3) verschwinden sie sofort. Im Datenblatt nach Art. 15 DSGVO stehen sie unter „Führungszeugnis-Einsichten“.

---

## Kurz nachschlagen

| Ich will … | Klickweg |
|---|---|
| Mitglied anlegen | Mitglieder → „Mitglied anlegen“ |
| Kündigung erfassen | Mitglied → „Kündigung erfassen“ |
| Liste drucken | Mitglieder → „Exportieren“ → „Liste zum Drucken (PDF)“ |
| LSB-Meldung | Mitglieder → „Auswertungen“ → „Bestandserhebung“ → „CSV“ |
| Online-Antrag einrichten | Einstellungen → „Aufnahme“ → „Formular anlegen“ |
| Bestätigung fürs Führungszeugnis | Mitglied → „Führungszeugnis“ → „Bestätigungsschreiben“ |
| Neue Anträge prüfen | Übersicht → „neue Online-Anträge“ (oder `/antraege`) |
| Mail an eine Gruppe | Gruppen → Gruppe → „E-Mail an die Gruppe“ |
| Kalender-Abo | Termine → „Kalender“ → „Abo-Link“ |
| Führungszeugnis-Pflicht setzen | Gruppen → Gruppe → „Führungszeugnis“ |
| Einsicht festhalten | Führungszeugnisse → Zeile → „Einsicht festhalten“ |
| Anwesenheitsliste | Termine → „Kalender“ → „Anwesenheit …“ |
| Portal-Code für ein Mitglied | Mitglied → „Portal-Code ausgeben“ (nur Admin) |
| Portalfunktionen | Einstellungen → „Verein“ → „Mitgliederportal“ |
| Auskunft nach DSGVO | Mitglied → „Datenschutz“ → „Auskunft (Art. 15)“ |
