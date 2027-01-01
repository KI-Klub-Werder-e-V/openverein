# OpenVerein-Anleitung (alle Kapitel)

Erzeugt aus den Kapiteln in docs/anleitung mit npm run docs. Nicht von Hand ändern.

# 1. Erste Schritte: Installation, Einrichtung und Datenübernahme

Dieses Kapitel bringt Deinen Verein von einem leeren Server bis zu den ersten importierten Mitgliedern. Es ist für die Person geschrieben, die OpenVerein im Verein einführt. Ein KI-Assistent kann den Schritten genauso folgen.

So liest Du die Anleitung:

- Begriffe in „Anführungszeichen“ sind genau die Beschriftungen in der App.
- Ein Pfeil zeigt den Klickweg: **Einstellungen → Zugänge → „Zugang anlegen“** heißt: links im Menü „Einstellungen“, oben den Reiter „Zugänge“, dann den Button „Zugang anlegen“.
- Werte in den Einstellungen änderst Du so: Klick auf den Wert (oder auf „hinzufügen“), tippen, „Speichern“ oder Enter. Escape bricht ab. Zahlenfelder speichern, sobald Du das Feld verlässt.
- Mit Strg+K (Mac: ⌘K) öffnest Du überall die Suche und springst zu jeder Seite.
- Steht hier „Das kann OpenVerein noch nicht.“, dann gibt es die Funktion wirklich nicht. Such nicht weiter.

---

## Checkliste: In dieser Reihenfolge einrichten

Die Reihenfolge ist wichtig. Spätere Schritte brauchen die früheren.

| # | Schritt | Wo | Abschnitt |
|---|---|---|---|
| 1 | Server installieren, HTTPS läuft | `./ovctl install` | [2](#2-auf-einem-eigenen-server-installieren) |
| 2 | Verein und erstes Admin-Konto anlegen, **sofort** nach der Installation | Einrichtungsseite | [3](#3-verein-anlegen-die-einrichtungsseite) |
| 3 | `DATA_KEY` getrennt von den Sicherungen aufbewahren, tägliches Backup per Cron | Server | [2.5](#25-sichern-zurückspielen-aktualisieren-prüfen) |
| 4 | Zweiten Faktor für Dein Admin-Konto einrichten | Einstellungen → Sicherheit | [4](#4-zweiten-faktor-einrichten) |
| 5 | Anschrift, E-Mail, Bank, Gläubiger-ID, Steuerdaten, Nummernmuster | Einstellungen → Verein | [5](#5-vereinsdaten-eintragen) |
| 6 | Absender einstellen und Test-E-Mail schicken | Einstellungen → E-Mail | [6](#6-e-mail-einrichten-und-testen) |
| 7 | Gruppen und Abteilungen anlegen | Gruppen | [7](#7-gruppen-anlegen) |
| 8 | Mitglieder importieren (Probelauf, dann Import) | Einstellungen → Import | [8](#8-mitglieder-aus-einem-anderen-programm-übernehmen) |
| 9 | Bankkonten mit Anfangssaldo, Beitragsarten, Beiträge zuordnen | Bank, Beiträge, Mitglied | [9](#9-weitere-anfangsdaten) |
| 10 | Zugänge für Vorstand, Kasse, Abteilungen anlegen | Einstellungen → Zugänge | [10](#10-zugänge-rollen-und-rechte) |

Die Übersicht (erste Seite nach der Anmeldung) zeigt unter „Erste Schritte“ vier dieser Punkte. Sie haken sich selbst ab, sobald die Daten da sind: „Anschrift und E-Mail des Vereins eintragen“, „Gruppen und Abteilungen anlegen“, „Erste Mitglieder erfassen“, „Weitere Zugänge für den Vorstand einrichten“.

---

## 1. Erst ausprobieren: die öffentliche Demo

Du willst OpenVerein erst ansehen, bevor Du einen Server mietest? Nimm die Demo.

1. Öffne `https://klub2.ki-klub-werder.de`.
2. Wähle „Als Vorstand ansehen“. Die Zugangsdaten stehen schon auf der Anmeldeseite.
3. Oder wähle „Als Mitglied ansehen“ für das Mitgliederportal. Der Anmeldecode steht dort gleich im Feld.

Gut zu wissen:

- Alle Personen und Zahlen sind erfunden ("SV Lindenhof 1921 e.V.").
- Die Demo wird regelmäßig zurückgesetzt (Vorgabe: alle 24 Stunden). Was Du eingibst, ist danach weg.
- Die Demo verschickt keine echten E-Mails. PDFs tragen ein Wasserzeichen.
- Zugänge, Rollen und API-Schlüssel sind in der Demo gesperrt.
- **Trag keine echten Mitgliederdaten in die Demo ein.**

---

## 2. Auf einem eigenen Server installieren

### 2.1 Was Du brauchst

- Einen Linux-Server mit Docker und Docker Compose v2 (`docker compose`, nicht `docker-compose`). Außerdem `git` und `openssl`.
- Eine Domain oder Subdomain, zum Beispiel `verein.example.org`. Ihr DNS-Eintrag (A bzw. AAAA) muss schon auf den Server zeigen.
- Offene Ports 80 und 443. Auf dem Server darf kein anderer Webserver diese Ports belegen.
- Ein SMTP-Konto für ausgehende E-Mails (beim Mailanbieter des Vereins oder bei einem Versanddienst). Du brauchst Server, Port, Benutzername und Passwort.
- Eine Absenderadresse, die dieses SMTP-Konto verwenden darf.

HTTPS musst Du nicht selbst einrichten. Caddy holt das Zertifikat automatisch, sobald die Domain auf den Server zeigt.

### 2.2 Installieren

1. Melde Dich per SSH auf dem Server an.
2. Hol den Code, zum Beispiel nach `/opt/openverein`:

   ```sh
   git clone https://github.com/KI-Klub-Werder-e-V/openverein.git /opt/openverein
   cd /opt/openverein
   ```

   Installiere aus dem Git-Ordner. `./ovctl update` holt Updates später mit `git pull`.
3. Starte die Installation:

   ```sh
   ./ovctl install
   ```

4. Beantworte die drei Fragen:
   - `Domain (z. B. verein.example.org):` nur der Name, ohne `https://`.
   - `Mailserver (smtp://benutzer:passwort@host:587):` siehe [2.3](#23-der-mailserver-smtp_url).
   - `Absender (z. B. TSV Musterstadt <vorstand@example.org>):` Name und Adresse, mit der die Mails hinausgehen.
5. Warte. `ovctl` legt `deploy/.env` an (nur für root lesbar, Modus 600), erzeugt ein Datenbankpasswort und den Schlüssel `DATA_KEY`, baut die App und startet Caddy, App und Datenbank.
6. Am Ende steht: `OpenVerein läuft: https://<Deine Domain>`.
7. **Öffne die Adresse sofort** und lege den Verein an (Abschnitt [3](#3-verein-anlegen-die-einrichtungsseite)). Solange das nicht passiert ist, kann jede Person, die die Adresse aufruft, den Verein anlegen und Admin werden.

Die Fragen lassen sich auch vorab beantworten, zum Beispiel für ein Skript:

```sh
DOMAIN=verein.example.org SMTP_URL='smtp://…' MAIL_FROM='TSV Musterstadt <vorstand@example.org>' ./ovctl install
```

`./ovctl install` läuft nur einmal. Gibt es `deploy/.env` schon, bricht es ab mit „Diese Installation läuft bereits“.

### 2.3 Der Mailserver (`SMTP_URL`)

Die Adresse hat diese Form:

| Fall | Beispiel |
|---|---|
| Port 587 mit STARTTLS (häufigster Fall) | `smtp://vorstand%40example.org:geheim@smtp.example.org:587` |
| Port 465 mit TLS von Anfang an | `smtps://vorstand%40example.org:geheim@smtp.example.org:465` |

Achtung bei Sonderzeichen: Enthält der Benutzername oder das Passwort `@`, `:`, `/`, `#`, `?` oder `%`, musst Du sie kodieren. `@` wird `%40`, `:` wird `%3A`, `/` wird `%2F`, `#` wird `%23`, `?` wird `%3F`, `%` wird `%25`. Ist der Benutzername Deine E-Mail-Adresse, schreibst Du also `vorstand%40example.org`.

So änderst Du den Mailserver später:

1. Öffne `deploy/.env` und ändere `SMTP_URL` oder `MAIL_FROM`.
2. Starte die App mit den neuen Werten neu:

   ```sh
   docker compose --project-directory deploy -f deploy/compose.yml --env-file deploy/.env up -d
   ```

3. Schick eine Test-E-Mail (Abschnitt [6](#6-e-mail-einrichten-und-testen)).

### 2.4 Die Einstellungen in `deploy/.env`

Auf dem Server wirken nur diese Werte:

| Variable | Bedeutung | Pflicht |
|---|---|---|
| `DOMAIN` | Domain der Installation. Daraus entstehen HTTPS-Zertifikat und alle Links in E-Mails. | ja |
| `SMTP_URL` | Mailserver, siehe oben. | ja |
| `MAIL_FROM` | Standard-Absender, zum Beispiel `"TSV Musterstadt <vorstand@example.org>"`. | ja |
| `POSTGRES_PASSWORD` | Datenbankpasswort. Von `ovctl install` erzeugt. Nicht ändern. | ja |
| `DATA_KEY` | Schlüssel für Bankdaten (IBANs, SEPA-Dateien). Von `ovctl install` erzeugt. **Nie ändern, nie verlieren.** | ja |
| `HTTP_PORT`, `HTTPS_PORT` | Andere Ports als 80/443. Nur beim Install als Umgebungsvariable setzen. | nein |
| `COMPOSE_PROJECT_NAME` | Name der Docker-Installation, wenn mehrere auf einem Server laufen. | nein |

**Zum `DATA_KEY`:** Er verschlüsselt alle IBANs. Ohne ihn sind die Bankdaten in einem Backup nicht mehr lesbar. Kopiere ihn gleich nach der Installation in den Passwortmanager des Vereins. Bewahre ihn **nicht** im selben Ordner wie die Backups auf. Startet der Server mit einem anderen Schlüssel, hält er an mit „DATA_KEY passt nicht zu dieser Datenbank“. Das schützt Deine Daten. Trag dann den alten Schlüssel wieder ein.

Andere Variablen aus `.env.example` (zum Beispiel `RATE_LIMIT_PER_MINUTE`, `MULTI_TENANT`) wirken im Server-Setup nicht, wenn Du sie nur in `deploy/.env` schreibst. `deploy/compose.yml` reicht sie nicht an die App weiter.

### 2.5 Sichern, zurückspielen, aktualisieren, prüfen

Alle Befehle laufen im Installationsordner, zum Beispiel `/opt/openverein`.

| Befehl | Was er tut |
|---|---|
| `./ovctl backup` | Sichert Datenbank und Dateien nach `backups/openverein-<Datum-Uhrzeit>/`, mit Prüfsummen (`SHA256SUMS`). Die App hält dafür ein paar Sekunden an. Es bleiben die letzten 14 Sicherungen. |
| `./ovctl restore backups/openverein-20261024-030000` | Prüft die Prüfsummen, sichert zuerst den jetzigen Stand und spielt dann die Sicherung ein. Du bestätigst mit dem Wort `zurückspielen`. |
| `./ovctl update` | Sichert, holt die neue Version (`git pull`), baut neu und startet. Kommt die neue Version nicht hoch, setzt es Code und Daten automatisch auf den Stand vor dem Update zurück. |
| `./ovctl doctor` | Prüft: Dienste laufen, Server und Datenbank antworten, `DATA_KEY` gesetzt, freier Speicher (mindestens 2 GB), letzte Sicherung jünger als 25 Stunden, Zertifikat noch mindestens 14 Tage gültig. Jede Zeile beginnt mit `ok` oder `WARN`. |
| `./ovctl logs` | Zeigt das Server-Log live. Beenden mit Strg+C. |

Tägliches Backup einrichten:

1. Öffne die Cron-Tabelle: `crontab -e`.
2. Füge diese Zeile ein (Pfad anpassen):

   ```cron
   15 3 * * * cd /opt/openverein && ./ovctl backup >> backups/backup.log 2>&1
   ```

3. Kopiere den Ordner `backups/` regelmäßig weg vom Server (zum Beispiel mit restic, rsync oder in die Storage Box des Hosters). Ein Backup nur auf demselben Server hilft nicht, wenn der Server ausfällt.

Das Backup enthält Bankdaten und persönliche Daten. Speichere es nur verschlüsselt oder an einem Ort, den nur der Vorstand erreicht.

Welche Version läuft, siehst Du in der App unter **Einstellungen → Info**: „Installierte Version“ und „Letztes Update“. „Auf Updates prüfen“ fragt auf GitHub nach der neuesten veröffentlichten Version und zeigt ihre Änderungen und den Befehl für den Server. Das Update selbst startest Du immer auf dem Server.

Gut zu wissen:

- `ovctl update` und `ovctl restore` legen selbst eine Sicherung an. Sie zählen zu den 14, die bleiben.
- Hat jemand nach einer Sicherung eine Person anonymisiert, anonymisiert OpenVerein sie nach dem Zurückspielen erneut. Das passiert beim Start von selbst.
- `ovctl doctor` prüft den Mailversand nicht. Dafür gibt es die Test-E-Mail (Abschnitt [6](#6-e-mail-einrichten-und-testen)).
- Verschlüsselte Backups, Backups direkt an einen anderen Ort und ein Gesamtexport per `ovctl`: Das kann OpenVerein noch nicht. Den Gesamtexport lädst Du in der App unter **Einstellungen → Gesamtexport**.

### 2.6 Wenn die Installation hakt

| Meldung oder Zeichen | Was Du tust |
|---|---|
| `Docker ist nicht installiert.` / `openssl fehlt.` | Installiere Docker (mit Compose-Plugin) bzw. `openssl` und starte `./ovctl install` neu. |
| `Der Server antwortet nicht. ./ovctl logs zeigt, warum.` | `./ovctl logs` lesen. Häufig: Mailserver-Adresse falsch geschrieben oder Port belegt. |
| Browser zeigt Zertifikatsfehler | DNS zeigt noch nicht auf den Server, oder Port 80 ist zu. Caddy braucht beides für das Zertifikat. |
| `deploy/.env gibt es schon.` | Die Installation läuft schon. Prüfe sie mit `./ovctl doctor`. |
| Du hast `ovctl install` abgebrochen und willst neu anfangen | Nur wenn noch keine echten Daten drin sind: `deploy/.env` löschen, dann `./ovctl install`. |

---

## 3. Verein anlegen: die Einrichtungsseite

Beim ersten Aufruf von `https://<Deine Domain>` erscheint die Seite „Verein einrichten“.

1. „Name des Vereins“: der volle Name, zum Beispiel `TSV Musterstadt 1890 e.V.`
2. „Dein Name“: Vor- und Nachname.
3. „E-Mail“: Deine Adresse. Mit ihr meldest Du Dich künftig an.
4. „Passwort“: mindestens 12 Zeichen. Ein Satz aus mehreren Wörtern ist ideal. Bekannte, geleakte Passwörter lehnt OpenVerein ab.
5. Klick auf „Verein anlegen“.

Du bist jetzt angemeldet und hast die Rolle „Admin“ für den ganzen Verein. OpenVerein legt dabei auch die eingebauten Rollen und einen Kontenplan für die Buchhaltung an.

Die Einrichtungsseite gibt es nur einmal. Danach führt jeder Aufruf zur Anmeldung.

Wichtig:

- Notiere Dein Passwort im Passwortmanager. **Eine Funktion „Passwort vergessen“ gibt es nicht.** Das kann OpenVerein noch nicht. Siehe [10.8](#108-gesperrt-handy-weg-passwort-vergessen).
- Die Zeitzone ist fest „Europe/Berlin“. Ändern kannst Du sie in der App nicht.

---

## 4. Zweiten Faktor einrichten

Mach das als Nächstes. Ohne zweiten Faktor kannst Du als Admin:

- keine weiteren Zugänge anlegen,
- keine Finanzdaten öffnen (Beiträge, Rechnungen, SEPA, Bank, Buchhaltung, Spenden),
- keine IBANs und Mandate importieren.

Oben erscheint dann der Hinweis „Für Finanzdaten brauchst Du die Anmeldung mit zweitem Faktor.“ mit dem Link „Jetzt einrichten“.

Du brauchst eine Authenticator-App auf dem Handy, zum Beispiel Aegis, 2FAS, Google Authenticator oder 1Password.

1. Öffne **Einstellungen → Sicherheit**.
2. Unter „Anmeldung mit zweitem Faktor“ klick auf „Jetzt einrichten“.
3. Gib bei „Dein Passwort zur Bestätigung“ Dein Passwort ein und klick auf „Weiter“.
4. Scanne den QR-Code mit der App. Geht das nicht, tipp den angezeigten Schlüssel von Hand ab.
5. Gib bei „2. Code aus der App“ den sechsstelligen Code ein und klick auf „Bestätigen“.
6. OpenVerein zeigt jetzt **zehn Wiederherstellungscodes**. Sie erscheinen nur dieses eine Mal. Druck sie aus oder speichere sie im Passwortmanager. Jeder Code gilt einmal, falls das Handy weg ist.

Ab jetzt fragt die Anmeldung nach dem Passwort auf der Seite „Bestätigen“ nach dem „Code“. Statt des Codes geht auch ein Wiederherstellungscode.

Neues Handy: **Einstellungen → Sicherheit → „Neues Handy einrichten“**. OpenVerein fragt dafür einen Code vom alten Handy ab.

Auf derselben Seite siehst Du unter „Angemeldet“ alle Geräte, auf denen Du angemeldet bist. „Andere Anmeldungen beenden“ meldet alle anderen ab.

---

## 5. Vereinsdaten eintragen

Öffne **Einstellungen → Verein** (der erste Reiter). Trag hier ein, was Briefe, Rechnungen und Lastschriften brauchen. Die Einzelheiten stehen in den Kapiteln [3](03-beitraege-und-rechnungen.md) und [5](05-buchhaltung-und-spenden.md) und im [Handbuch für die Kasse](../handbuch-kasse.md).

**Abschnitt „Verein“**

- „Name“: so steht der Verein überall.
- „Vereinsfarben“: „Hauptfarbe“ (Navigationsleiste) und „Akzentfarbe“ (Buttons, Auswahl). Farbe wählen, dann „Übernehmen“. Die Vorschau zeigt die passende Schriftfarbe. Ein Hinweis macht Dich auf schwachen Kontrast von Akzentschrift oder Markierungen aufmerksam. Optional.

**Abschnitt „Briefkopf und Bankverbindung“** (Pflicht vor der ersten Rechnung)

- „Straße“, „PLZ“, „Ort“, „E-Mail“. Ohne diese vier bleibt der Punkt in der Übersicht offen.
- „Bank“, „IBAN“, „BIC“: das Konto, auf das Mitglieder zahlen. Mit IBAN druckt OpenVerein einen GiroCode auf Rechnungen.
- „Gläubiger-ID“: nur für SEPA-Lastschriften. Die Bundesbank vergibt sie (Form `DE98ZZZ09999999999`). Kommst Du von einem anderen Programm, nimm **dieselbe** Gläubiger-ID. Dann bleiben die alten Mandate gültig.
- „Vorabankündigung“: Tage zwischen Rechnung und Lastschrift. Standard 14.
- „Verwendungszweck“: Text auf dem Kontoauszug, bis 140 Zeichen, zum Beispiel `Beitrag {{mitgliedsnummer}} {{zeitraum}}`.

**Abschnitt „Steuer und E-Rechnung“** (nur nötig, wenn Ihr Rechnungen an Firmen oder Behörden schreibt)

- „USt-IdNr.“, „Steuernummer“, „Vereinsregister“ (zum Beispiel „VR 1234, Amtsgericht Musterstadt“), „Ansprechperson“, „Telefon“.
- „Kleinunternehmer“: Haken, wenn Ihr nach § 19 UStG keine Umsatzsteuer ausweist.

**Abschnitt „Rechnungen“**

- „Rechnungsnummern“ und „Stornonummern“: Muster, Vorgabe `R-{YYYY}-{seq:5}` und `S-{YYYY}-{seq:5}`. Die Zählung beginnt bei 1. Einen Startwert kannst Du nicht eintragen. Hat das alte Programm schon Rechnungen mit demselben Muster geschrieben, wähl ein anderes Präfix, damit keine Nummer doppelt vorkommt.
- „Zahlungsziel“, „Standardtexte“: siehe [Kapitel 3](03-beitraege-und-rechnungen.md).
- „Mahnstufen“ siehst Du hier nur. Ändern geht bisher nur über die API (`PATCH /api/v1/organization`).

**Abschnitt „Mitgliedschaft“** (vor dem Import prüfen)

- „Mitgliedsnummern“: Muster für neue Nummern, Vorgabe `{seq:4}` (also `0001`, `0002` …). Übernimmst Du Nummern aus dem alten Programm, stell das Muster **vor dem Import** auf deren Form ein. Beispiel: Die alten Nummern sind `1` bis `350`, dann nimm `{seq}`. Sonst bekommen neue Mitglieder Nummern in einer anderen Form.
- „Kündigungsfrist“: Wochen und „zu jedem Tag“, „zum Monatsende“, „zum Quartalsende“, „zum Halbjahresende“, „zum Jahresende“ (31. Dezember) oder „zum Ende des Geschäftsjahres“, wie in Eurer Satzung. Das Geschäftsjahr stellst Du in der Buchhaltung unter „Wirtschaftsjahr“ ein. Beginnt es zum Beispiel im April, schlägt OpenVerein den 31. März vor.
- „Glückwünsche“: Geburtstags- und Jubiläumsmails. Standard ist „keine Geburtstagsgrüße“.

**Abschnitt „Mitgliederportal“**: Haken für das, was Mitglieder im Portal tun dürfen. Siehe [Kapitel 2](02-mitglieder-und-vereinsleben.md).

---

**Helles oder dunkles Design:** OpenVerein richtet sich nach der Einstellung Deines Geräts. Mit dem Sonne- oder Mond-Symbol neben „Suchen“ (am Handy unter „Mehr“, im Mitgliederportal oben rechts) schaltest Du um. Die Wahl gilt nur auf diesem Gerät. Ausdrucke, PDFs und der Kalender auf Eurer Website bleiben hell.

## 6. E-Mail einrichten und testen

OpenVerein schickt E-Mails über den Mailserver aus `SMTP_URL` (Abschnitt [2.3](#23-der-mailserver-smtp_url)). In der App stellst Du nur Absender und Texte ein.

1. Öffne **Einstellungen → E-Mail**.
2. Unter „Absender“:
   - „Name“: zum Beispiel `TSV Musterstadt`. Leer = Vereinsname.
   - „Adresse“: leer = „Standard des Servers“ (`MAIL_FROM`). Trag nur eine Adresse ein, die Dein Mailserver senden darf.
   - „Antworten an“: wohin Antworten gehen. Leer = an den Absender.
   - „Tempo“: E-Mails pro Minute. Senk den Wert, wenn Dein Anbieter ein Limit hat.
3. Klick auf „Test-E-Mail an mich“. Sie geht an die E-Mail-Adresse Deines Zugangs.
4. Lies die Meldung:
   - „Test-E-Mail an … ist beim Mailserver angekommen.“ heißt: Der Mailserver hat sie angenommen. Schau trotzdem in Dein Postfach und in den Spam-Ordner.
   - Darunter stehen Hinweise zu SPF und DMARC für die Domain der Absenderadresse. Fehlt einer der Einträge, landen Vereinsmails oft im Spam. Lass den Eintrag beim Domain-Anbieter ergänzen. DKIM richtet Dein Mailanbieter ein.
   - Eine rote Meldung heißt: Der Mailserver hat abgelehnt oder ist nicht erreichbar. Prüf `SMTP_URL` (Abschnitt [2.3](#23-der-mailserver-smtp_url)).

Weitere Teile der Seite:

- „Texte“: die Vorlagen für Rechnungen, Mahnungen, Einladungen und Glückwünsche. „Bearbeiten“ öffnet eine Vorlage. „Auf Standard zurücksetzen“ holt den Originaltext zurück.
- „Gesperrte Adressen“: Adressen, die nicht zustellbar waren. „Freigeben“ hebt die Sperre auf.
- Steht oben „Versand angehalten: …“, hat OpenVerein den Versand wegen Fehlern gestoppt. Prüf den Mailserver, schick Dir eine Test-E-Mail und klick dann auf „Versand fortsetzen“.

Den Reiter „E-Mail“ sieht nur, wer Rechte auf „Kommunikation“ hat. Den Test-Button und die Absenderfelder ändert nur, wer „Einstellungen“ schreiben darf.

---

## 7. Gruppen anlegen

Leg Gruppen an, bevor Du Mitglieder importierst oder Zugänge auf Abteilungen beschränkst.

1. Öffne **Gruppen → „Gruppe anlegen“**.
2. Leg Abteilungen, Mannschaften und den Vorstand an.

Der Import legt fehlende Gruppen auch selbst an (Abschnitt [8](#8-mitglieder-aus-einem-anderen-programm-übernehmen)). Eigene Gruppen vorher anzulegen gibt Dir aber saubere Namen. Mehr in [Kapitel 2](02-mitglieder-und-vereinsleben.md) und im [Handbuch für Vorstand und Verwaltung](../handbuch-verwaltung.md).

---

## 8. Mitglieder aus einem anderen Programm übernehmen

### 8.1 Was Du dafür brauchst

- Rechte: „Import und Export“ **und** „Mitglieder“ auf „Schreiben“, für den ganzen Verein. Ein auf Gruppen beschränkter Zugang kann nicht importieren („Importe laufen für den ganzen Verein.“).
- Für IBANs und Mandate zusätzlich: „SEPA“ auf „Schreiben“ und einen eingerichteten zweiten Faktor (Abschnitt [4](#4-zweiten-faktor-einrichten)).
- Eine CSV-Datei mit Kopfzeile.

### 8.2 Die Datei vorbereiten

**Aus easyVerein:** Mitglieder → Import/Export → „Mitgliederdaten aller Tabelleneinträge exportieren“ als CSV.

**Aus Netxp Verein:** In der Mitgliederliste den Filter zurücksetzen, auch Ausgetretene und Verstorbene einschließen. Über „Spalten hinzufügen“ alle Spalten einblenden, dann „Liste exportieren“ mit „Ja“. Das ergibt eine CSV-Datei. Wähl beim Import die Herkunft „Netxp“. Was dabei anders ist, steht in Abschnitt [8.8](#88-aus-netxp-verein-übernehmen).

**Aus anderen Programmen oder Excel:** Exportiere eine CSV-Datei. In Excel: „Datei → Speichern unter → CSV UTF-8 (durch Trennzeichen getrennt)“.

Was OpenVerein liest:

- Nur CSV (`.csv`). Excel-Dateien (`.xlsx`) direkt: Das kann OpenVerein noch nicht.
- Trennzeichen `;`, `,` oder Tabulator, erkannt aus der Kopfzeile.
- Zeichensatz UTF-8, Windows-1252 (ältere Excel-Exporte) oder UTF-16 (Excel „Unicode-Text“), automatisch erkannt.
- Höchstens 5 MB und 10.000 Zeilen pro Datei. Größere Dateien teilst Du auf.
- Datumsangaben als `03.02.1990`, `3.2.1990` oder `1990-02-03`.
- Eine Zeile pro Mitglied.

Prüf vor dem Import:

- Jede Zeile hat einen Nachnamen oder einen Firmennamen.
- Jede Zeile hat ein **Eintrittsdatum**. Ohne Eintrittsdatum wird die Zeile nicht importiert. Das gilt auch für Zeilen, die ein vorhandenes Mitglied nur aktualisieren sollen.
- Straße und Hausnummer stehen in **einer** Spalte. Hat Dein Export zwei Spalten, füge sie vorher in der Tabelle zusammen.
- Mehrere Gruppen stehen in einer Zelle, getrennt durch Komma, Semikolon oder `|`.

### 8.3 Diese Spalten kennt OpenVerein

OpenVerein ordnet die Spalten nach ihrem Namen selbst zu. Du kannst jede Zuordnung ändern.

| Ziel in OpenVerein („wird zu“) | Erkannte Spaltennamen (Auswahl) | Hinweis |
|---|---|---|
| „Mitgliedsnummer“ | Mitgliedsnummer, Mitgliedsnr, Nummer | höchstens 40 Zeichen, darf nicht schon vergeben sein |
| „Vorname“ | Vorname | |
| „Nachname“ | Nachname, Familienname, Name | Pflicht, wenn keine Firma |
| „Firma“ | Firma, Organisation, Unternehmen | ohne Nachname wird es ein Firmenmitglied |
| „Geburtsdatum“ | Geburtsdatum, Geburtstag | |
| „E-Mail“ | E-Mail, E-Mail-Adresse, Mail | muss gültig sein |
| „Telefon“ | Telefon, Mobil, Handy | |
| „Straße“ | Straße, Straße und Hausnummer, Adresse | |
| „PLZ“ | PLZ, Postleitzahl | |
| „Ort“ | Ort, Stadt, Wohnort | |
| „Land“ | Land | „Deutschland“, „Österreich“, „AT“ …; unbekannt = Deutschland |
| „Eintritt“ | Eintrittsdatum, Eintritt, Mitglied seit | **Pflicht** |
| „Austritt“ | Austrittsdatum, Austritt | setzt den Status, siehe unten |
| „Gruppen“ | Gruppen, Abteilung, Mitgliedsgruppen | unbekannte Namen werden neue Gruppen |
| „IBAN“ | IBAN | nur zusammen mit Mandatsdatum, siehe unten |
| „BIC“ | BIC, SWIFT | |
| „Kontoinhaber:in“ | Kontoinhaber | höchstens 70 Zeichen; leer = Name des Mitglieds |
| „Mandatsreferenz“ | Mandatsreferenz, Mandats-ID, SEPA-Mandat | |
| „Mandat unterschrieben am“ | Datum des SEPA-Mandats, Mandatsdatum | |
| „Notiz“ | Notiz, Bemerkung, Kommentar | |

Alles andere bleibt auf „nicht übernehmen“.

### 8.4 Probelauf

Der Probelauf schreibt nichts. Er zeigt für jede Zeile, was passieren würde.

1. Öffne **Einstellungen → Import**.
2. Bei „CSV-Datei“ wähl die Datei.
3. Bei „Herkunft“ wähl „easyVerein“, „Campai“, „Netxp“ oder „Andere Tabelle“. (Die Auswahl wird beim Import vermerkt. Die Spaltenzuordnung ist in beiden Fällen dieselbe.)
4. Bei „Vorhandene Mitglieder erkennen an“ wähl, woran OpenVerein Mitglieder erkennt, die es schon gibt:
   - „Mitgliedsnummer“: am sichersten, wenn die Datei Nummern hat.
   - „E-Mail-Adresse“: E-Mail **und** Vorname müssen passen (Familien teilen sich oft eine Adresse).
   - „Nachname und Geburtsdatum“: dazu muss auch der Vorname passen.
   Beim allerersten Import in einen leeren Verein ist das egal. Es zählt, wenn Du dieselbe Datei später noch einmal einspielst.
5. Klick auf „Probelauf“.
6. Unter „Spalten“ siehst Du jede Spalte der Datei und „wird zu“. Prüf jede Zeile. Ändere falsche Zuordnungen. Danach klick auf „Probelauf mit dieser Zuordnung“.
7. Unter „Probelauf“ stehen vier Zahlen: „neu“, „aktualisiert“, „übersprungen“, „mit Fehlern“.
   - „Neue Gruppen: …“ nennt Gruppen, die der Import anlegen wird. Prüf hier Tippfehler: „Fussball“ und „Fußball“ wären zwei Gruppen.
   - Darunter steht jede auffällige Zeile mit Zeilennummer und Grund, markiert als „Fehler“, „übersprungen“ oder „Hinweis“.
8. Korrigiere die Fehler in der Datei, wähl sie neu aus und starte den Probelauf erneut. Wiederhole das, bis Dir das Ergebnis passt.

Häufige Meldungen:

| Meldung | Was Du tust |
|---|---|
| „Eintrittsdatum fehlt.“ | Eintrittsdatum ergänzen. Kennt Ihr es nicht, nimm ein bekanntes Datum (zum Beispiel 01.01. des Eintrittsjahres) und vermerk das in der Notiz. |
| „Nachname oder Firma fehlt.“ | Name ergänzen oder Zeile löschen. |
| „… ist kein Datum.“ | Datum als `TT.MM.JJJJ` schreiben. |
| „IBAN ist ungültig.“ | IBAN prüfen. |
| „IBAN ohne Mandatsdatum: Das Mandat wird nicht übernommen.“ | Mandatsdatum ergänzen, sonst geht die IBAN dieser Person nicht mit. |
| „Mitgliedsnummer … ist schon vergeben.“ | Nummer doppelt in der Datei oder schon im Verein. |
| „Mehrere Mitglieder passen zu dieser Zeile.“ | Mitgliedsnummer ergänzen und mit „Mitgliedsnummer“ als Schlüssel importieren. |
| „Kommt in der Datei doppelt vor.“ | Doppelte Zeile löschen. |
| „Austritt liegt vor dem Eintritt.“ | Daten prüfen. |
| „Gruppe „…“ ist archiviert.“ | Gruppe wieder aktivieren oder Namen in der Datei ändern. |
| „Die Spalte „…“ darfst Du nicht sehen, also auch nicht importieren.“ | Deine Rolle blendet dieses Feld aus. Spalte auf „nicht übernehmen“ setzen oder jemand mit vollen Rechten importiert. |
| „Diese Datei wurde am … schon importiert.“ | Nur ein Hinweis. Ein zweiter Lauf aktualisiert nur, was sich geändert hat. |

### 8.5 Importieren

1. Passt der Probelauf, klick auf den Button „… Mitglieder importieren“ (die Zahl ist „neu“ plus „aktualisiert“).
2. OpenVerein importiert genau das, was der Probelauf gezeigt hat. Hast Du danach etwas geändert, kommt „Datei oder Einstellungen haben sich seit dem Probelauf geändert.“ Starte den Probelauf dann neu.
3. Zeilen mit Fehlern werden übersprungen. Alle anderen werden importiert.
4. Oben steht danach: „Importiert: … neu, … aktualisiert, … Zeilen mit Fehlern übersprungen.“ Darunter folgt ein Bericht je Zeile.
5. Korrigiere die übersprungenen Zeilen in einer neuen Datei und importiere nur diese nach.

Was der Import anlegt:

- **Mitglieder** mit Person, Anschrift, Kontaktdaten, Geburtsdatum, Mitgliedsnummer (fehlt sie, vergibt OpenVerein eine nach dem Muster) und Notiz.
- **Status** aus den Daten: Eintritt in der Zukunft = künftiges Mitglied. Austritt in der Vergangenheit = „Ehemalig“. Austritt in der Zukunft = „Gekündigt“. Sonst aktiv.
- **Gruppenmitgliedschaften** ab dem Eintrittsdatum. Bei Ehemaligen enden sie am Austrittsdatum.
- **Neue Gruppen** für unbekannte Gruppennamen.
- **SEPA-Mandate**, wenn IBAN **und** „Mandat unterschrieben am“ in der Zeile stehen. Die Mandatsreferenz bleibt erhalten (fehlt sie, vergibt OpenVerein eine). Das Mandat gilt als schon benutzt, die nächste Lastschrift läuft also als Folgelastschrift. Die Zahlungsart des Mitglieds wird Lastschrift. Für ausgetretene Mitglieder legt OpenVerein kein Mandat an.

Was ein zweiter Import mit vorhandenen Mitgliedern macht:

- Er füllt aus, was in der Datei steht. Leere Zellen löschen nie etwas. Die alten Werte stehen im Änderungsprotokoll (**Einstellungen → Protokoll**).
- Eintrittsdatum und Mitgliedsnummer bleiben, wie sie sind.
- Gruppen kommen ab heute dazu. Vorhandene werden nicht doppelt angelegt.
- Hat das Mitglied schon ein Mandat, ersetzt der Import es nicht.

### 8.6 Einen Import zurücknehmen

1. Öffne **Einstellungen → Import**. Unten unter „Bisherige Importe“ steht jeder Lauf.
2. Klick beim Lauf auf „Zurücknehmen“.
3. Bestätige „Neu angelegte Mitglieder löschen?“ mit „Ja“.

Das löscht die Mitglieder, Gruppen, Gruppenmitgliedschaften und Mandate, die dieser Import **neu** angelegt hat. Änderungen an vorhandenen Mitgliedern bleiben.

Das geht nur, solange noch nichts darauf aufbaut. Sonst kommt „Der Import lässt sich nicht mehr zurücknehmen.“ mit dem Grund, zum Beispiel „Darauf bauen schon Beitragszuordnungen auf.“ Nimm einen fehlerhaften Import also gleich zurück, bevor Du Beiträge zuordnest oder Rechnungen schreibst.

### 8.7 Was der Import nicht übernimmt

Das kann OpenVerein noch nicht importieren. Trag es von Hand ein oder lass es im alten Programm:

- **Beitragszuordnungen** (wer welchen Beitrag zahlt), außer aus Netxp (Abschnitt [8.8](#88-aus-netxp-verein-übernehmen)). Sonst ordnest Du sie je Mitglied zu (Abschnitt [9](#9-weitere-anfangsdaten)).
- **Haushalte und Familien** (wer für wen zahlt). Anlegen unter Mitglieder → Haushalte.
- **Offene Rechnungen, Guthaben, bezahlte Beiträge.** Achte darauf, dass der erste Beitragslauf in OpenVerein keinen Zeitraum abrechnet, den das alte Programm schon abgerechnet hat.
- **Buchungen und Kontoumsätze** früherer Zeiträume, **Spenden** und **Zuwendungsbestätigungen**.
- **Eigene Felder** (Zusatzfelder des alten Programms). Lege sie unter **Einstellungen → Felder** an und trag die Werte von Hand ein. Oder schreib sie vorerst in die Spalte „Notiz“.
- **Dokumente und Dateien.**
- **Passwörter.** Mitglieder melden sich im Portal mit einem Code per E-Mail an. Sie brauchen dafür nur eine E-Mail-Adresse in ihrem Datensatz.
- **IBANs ohne Mandatsdatum.** Eine Bankverbindung ohne Mandat speichert OpenVerein nicht.
- Excel-Dateien direkt, mehrere Dateien auf einmal oder ein Abruf direkt aus easyVerein.

Die Daten des alten Programms solltest Du deshalb exportiert aufheben, bis alles übernommen und geprüft ist.

### 8.8 Aus Netxp Verein übernehmen

Netxp hat keinen Vollexport. Alles kommt aus der einen Mitgliederliste mit allen Spalten (Abschnitt [8.2](#82-die-datei-vorbereiten)). Du lädst sie zweimal hoch: erst für die Mitglieder, dann für die Beiträge.

**Vorher:** Netxp führt als Austrittsdatum oft den Tag, an dem die Kündigung einging. Trag in Netxp das wirksame Ende ein, bevor Du exportierst. Der Probelauf weist auf Austrittsdaten hin, die kein 31.12. sind, wenn „Abmeldung erhalten“ gefüllt ist. Er ändert sie aber nicht.

**Mitglieder** (Einstellungen → Import → „Mitglieder“, Herkunft „Netxp“). Die Spalten werden fest zugeordnet:

- „ID“ ist die ID im bisherigen System. Daran erkennt OpenVerein die Mitglieder bei einem zweiten Lauf wieder.
- „Nr.“ wird die Mitgliedsnummer. Netxp vergibt die Nummern Ausgetretener neu. Steht eine Nummer zweimal in der Datei, behält sie das Mitglied, das noch dabei ist. Das ausgetretene bekommt eine neue Nummer, die alte steht in seiner Notiz.
- „Eintrittsdatum“ ist der Eintritt (nicht „Mitglied seit“). „Abmeldung erhalten“ ist der Eingang der Kündigung.
- „Spartennamen“ werden Abteilungen. „Gesamt Mitglieder“ ist keine Abteilung und fällt weg. Ehrenmitglieder kommen in die Gruppe „Ehrenmitglieder“. Die automatischen Netxp-Gruppen nach Alter und Geschlecht werden nicht übernommen.
- Status „verstorben“ und ein Eintrag in „Ausschluss“ werden Austrittsgrund. „ausgetreten“ oder „verstorben“ ohne Austrittsdatum ist ein Fehler.
- „Info“ wird die Notiz, mit allen Zeilenumbrüchen.
- **Mandate kommen aus den Zahler-Spalten.** Mandatsreferenz ist die „Zahler ID“, also die Netxp-ID des Zahlers. IBAN, BIC, Kontoinhaber und Datum kommen aus „Zahler …“, nicht aus den eigenen Bankspalten des Mitglieds. Ein Mandat gibt es nur, wenn „Zahler SEPA erlaubt“ gesetzt ist.
- **Familien:** Zahlt jemand anderes für das Mitglied, bekommt es kein eigenes Mandat und keine Zahlungsart Lastschrift. Der Probelauf nennt den Zahler. Leg dafür unter Mitglieder → Haushalte einen Haushalt an.

**Beiträge** (Einstellungen → Import → „Beiträge“). Leg vorher unter **Beiträge** die Beitragsarten an, die der Verein künftig nutzt.

1. Wähl dieselbe Datei und den **Stichtag**: den ersten Tag, den OpenVerein abrechnet, meist der 1. Januar. Alles davor ist im alten Weg erledigt.
2. Klick „Probelauf“. Unter „Beitragsarten“ stehen alle Netxp-Beiträge der Datei, mit der Zahl der Mitglieder, bei denen er am Stichtag noch läuft, und dem Betrag in Netxp.
3. Wähl bei jedem Netxp-Beitrag die Beitragsart in OpenVerein und ob er Hauptbeitrag ist. Was Du auf „nicht übernehmen“ lässt, kommt nicht mit. Anteilige Beiträge des Eintrittsjahres und beendete Beiträge laufen am Stichtag nicht mehr und kommen ohnehin nicht mit.
4. Klick „Probelauf mit dieser Zuordnung“. Zwei Hauptbeiträge zur selben Zeit oder ein Mitglied, das es in OpenVerein nicht gibt, sind Fehler der Zeile.
5. Klick „Beiträge für … Mitglieder übernehmen“.

Jede Zuordnung beginnt am Netxp-Datum. Abgerechnet wird erst ab dem Stichtag, und für übernommene Zuordnungen gibt es keine Aufnahmegebühr. Ein zweiter Lauf legt nichts doppelt an. Den Beitragsimport nimmst Du unter „Bisherige Importe“ zurück, solange noch nichts davon abgerechnet ist. Den Mitgliederimport kannst Du erst danach zurücknehmen.

**Vor dem ersten Einzug:** Trag unter **Einstellungen → Verein** die Gläubiger-ID ein, dieselbe wie bisher. Vergleich dann einige Mandatsreferenzen in OpenVerein mit einer bisherigen Sammellastschrift. Stimmen sie nicht, zieh nicht ein: Die Bank kennt die Mandate unter den alten Referenzen.

---

## 9. Weitere Anfangsdaten

Die Einzelheiten stehen in den Kapiteln [3](03-beitraege-und-rechnungen.md), [4](04-bank-und-sepa.md) und [5](05-buchhaltung-und-spenden.md) und im [Handbuch für die Kasse](../handbuch-kasse.md), Abschnitt 1. Hier nur die Reihenfolge:

1. **Bankkonten mit Anfangssaldo:** **Bank → „Bankkonto anlegen“**. „Name“, „IBAN“, „BIC (optional)“, „Saldo am“ (der Stichtag, ab dem Ihr in OpenVerein bucht) und „Anfangssaldo“. Dann „Anlegen“.
2. **Konten für die Steuerberatung:** **Buchhaltung → Konten**. Trag in der Spalte DATEV die Kontonummern Eurer Steuerberatung ein.
3. **Beitragsarten:** **Beiträge → „Beitragsart anlegen“**.
4. **Beiträge zuordnen:** im Mitglied „Beitrag zuordnen“. Das geht nur einzeln, Mitglied für Mitglied. Allen Mitgliedern einer Gruppe auf einmal einen Beitrag zuordnen: Das kann OpenVerein noch nicht.

---

## 10. Zugänge, Rollen und Rechte

Ein **Zugang** ist eine Anmeldung für die Verwaltung. Eine Person, ein Zugang. Admins müssen keine Mitglieder sein. Mitglieder brauchen für das Portal keinen Zugang.

### 10.1 Die eingebauten Rollen

| Rolle | Darf schreiben in | Darf lesen | Ausgeblendete Felder | Zweiter Faktor |
|---|---|---|---|---|
| „Admin“ | alles | alles | keine | Pflicht |
| „Kassenwart“ | Beiträge, Rechnungen, SEPA, Bank, Buchhaltung, Spenden, Kommunikation, Import und Export | Mitglieder, Gruppen, Dokumente, Termine, Einstellungen, Protokoll | keine | Pflicht |
| „Vorstand“ | Mitglieder, Kommunikation, Dokumente, Termine | Gruppen, Beiträge, Rechnungen, Buchhaltung, Spenden | IBAN, Notizen | Pflicht |
| „Abteilungsleitung“ | Mitglieder, Kommunikation, Termine | Gruppen, Beiträge, Rechnungen, Dokumente | IBAN | nein |
| „Trainer:in“ | Kommunikation, Termine | Mitglieder, Gruppen, Dokumente | IBAN, Notizen | nein |
| „Steuerberatung“ | nichts | Mitglieder, Beiträge, Rechnungen, SEPA, Bank, Buchhaltung, Spenden, Import und Export | IBAN, Notizen, Geburtsdatum, E-Mail, Telefon, Geschlecht | Pflicht |
| „Kassenprüfung“ | nichts | Mitglieder, Gruppen, Finanzen, Dokumente, Protokoll, Import und Export | Notizen | Pflicht |

Den genauen Stand siehst Du unter **Einstellungen → Rollen**. Klick auf eine Rolle, dann siehst Du jedes Modul mit „Kein Zugriff“, „Lesen“ oder „Schreiben“.

Der zweite Faktor ist Pflicht für jede Rolle, die in Beiträge, Rechnungen, SEPA, Bank, Buchhaltung oder Spenden schreiben darf, und für „Vorstand“, „Steuerberatung“ und „Kassenprüfung“. Ohne ihn bleiben die Finanzbereiche für diese Person zu.

### 10.2 Zugang anlegen und einladen

Voraussetzung: Du hast den zweiten Faktor eingerichtet (Abschnitt [4](#4-zweiten-faktor-einrichten)). Sonst kommt „Dafür brauchst Du die Anmeldung mit zweitem Faktor.“

1. Öffne **Einstellungen → Zugänge**.
2. Klick auf „Zugang anlegen“.
3. Trag „Name“ und „E-Mail“ ein.
4. Wähl die „Rolle“.
5. Optional: Hak unter „Beschränkt auf Gruppen“ die Gruppen an (siehe [10.4](#104-auf-abteilungen-beschränken)). Leer = ganzer Verein.
6. Klick auf „Anlegen und Link erzeugen“.
7. Ist Dein letzter Code älter als zehn Minuten, fragt OpenVerein unter „Kurz bestätigen“ nach einem frischen „Code“. Gib ihn ein und klick auf „Bestätigen“.
8. OpenVerein schickt die Einladung per E-Mail an die Person. Zusätzlich zeigt es den „Einladungslink, 7 Tage gültig“. Er erscheint nur dieses eine Mal. Mit „Link kopieren“ kannst Du ihn selbst weitergeben, zum Beispiel falls die E-Mail nicht ankommt.

In der Liste steht die Person jetzt mit Status „eingeladen“.

Ist der Link abgelaufen: Klick in der Liste auf die Person, dann „Neuen Einladungslink“. Der alte Link wird ungültig.

### 10.3 Die Einladung annehmen (für die eingeladene Person)

1. Öffne den Link aus der E-Mail. Die Seite heißt „Willkommen“.
2. Gib bei „Neues Passwort“ ein Passwort mit mindestens 12 Zeichen ein.
3. Klick auf „Passwort setzen und anmelden“.
4. Hat Deine Rolle Finanzrechte, richte gleich den zweiten Faktor ein (Abschnitt [4](#4-zweiten-faktor-einrichten)).

Meldung „Der Einladungslink ist ungültig oder abgelaufen.“: Bitte den Admin um einen neuen Link.

### 10.4 Auf Abteilungen beschränken

Eine Abteilungsleitung soll nur ihre Abteilung sehen? Dann beschränkst Du den Zugang auf Gruppen.

1. Die Gruppen müssen schon existieren (Abschnitt [7](#7-gruppen-anlegen)). Ohne Gruppen zeigt das Formular „Beschränkt auf Gruppen“ gar nicht an.
2. Beim Anlegen oder in der Person unter „Beschränkt auf Gruppen“ die Gruppen anhaken.
3. „Rolle speichern“ (beim Ändern) bzw. „Anlegen und Link erzeugen“ (beim Anlegen).

Was die Beschränkung bewirkt:

- Die Person sieht nur Mitglieder dieser Gruppen. Andere Mitglieder gibt es für sie nicht.
- Ehemalige Mitglieder dieser Gruppen bleiben zwölf Monate lesbar.
- Bei Familienrechnungen sieht sie nur die Zeilen ihrer Mitglieder.
- Importe, den Gesamtexport und einige Aktionen für den ganzen Verein kann sie nicht ausführen.

In der Liste steht hinter der Rolle dann „(Gruppen)“.

### 10.5 Rechte prüfen

Klick in **Einstellungen → Zugänge** auf eine Person. Unter „Berechtigungen prüfen“ steht jedes Modul mit „Lesen“ oder „Schreiben“ und gegebenenfalls „nur …“ für die Gruppen. Darunter stehen die „Ausgeblendete Felder“.

Ganz oben siehst Du außerdem „zweiter Faktor eingerichtet“ oder „nicht eingerichtet“ und wann die Person zuletzt angemeldet war.

### 10.6 Eine eigene Rolle anlegen

Eingebaute Rollen lassen sich nicht ändern. Du kopierst eine und passt die Kopie an.

1. Öffne **Einstellungen → Rollen**.
2. Klick bei der passenden Rolle auf „Kopieren“ (oder öffne sie und klick auf „Als eigene Rolle kopieren“).
3. Die Kopie heißt „… (Kopie)“ und öffnet sich.
4. Stell je Modul „Kein Zugriff“, „Lesen“ oder „Schreiben“ ein. Jede Änderung speichert sofort.
5. Hak unter „Ausgeblendete Felder“ an, was diese Rolle nicht sehen soll: „IBAN“, „Notizen“, „Geburtsdatum“, „E-Mail“, „Telefon“, „Geschlecht“.

Gut zu wissen:

- Den Namen „… (Kopie)“ kannst Du in der App nicht ändern. Das kann OpenVerein noch nicht (über die API geht es mit `PATCH /api/v1/roles/<id>`).
- Eine eigene Rolle löschen geht in der App nicht, nur über die API (`DELETE /api/v1/roles/<id>`), und nur, wenn niemand sie hat.
- Du kannst niemandem mehr Rechte geben, als Du selbst hast.

### 10.7 Wann OpenVerein den Code noch einmal verlangt

Bei heiklen Aktionen fragt OpenVerein unter „Kurz bestätigen“ nach einem frischen Code aus der Authenticator-App. Ein Code gilt dann zehn Minuten. Das betrifft:

- Zugang anlegen, neuen Einladungslink erzeugen, Rolle ändern, Zugang sperren oder entsperren
- zweiten Faktor einer anderen Person zurücksetzen
- eigene Rollen anlegen (auch per „Kopieren“), ändern oder löschen
- „Neues Handy einrichten“
- API-Schlüssel und Agenten-Tokens erstellen
- den Gesamtexport
- Einzug anlegen (SEPA-Datei) und Einzug freigeben
- Sperrdatum der Buchhaltung zurücksetzen
- Dublette archivieren, Person anonymisieren
- Anmeldecode für das Portal von Hand ausgeben
- Anmeldung über das Vereins-Konto einrichten

Wer keinen zweiten Faktor eingerichtet hat, kann diese Aktionen gar nicht ausführen.

### 10.8 Gesperrt, Handy weg, Passwort vergessen

- **Zugang sperren:** Person anklicken → „Zugang sperren“. Entsperren mit „Zugang entsperren“. Dich selbst kannst Du nicht sperren. Mindestens ein aktiver Zugang muss „Admin“ für den ganzen Verein bleiben.
- **Handy weg:** Melde Dich mit einem Wiederherstellungscode an und richte unter **Einstellungen → Sicherheit** ein neues Handy ein. Ohne Codes: Ein anderer Admin klickt bei Dir auf „Zweiten Faktor zurücksetzen“. Danach richtest Du ihn neu ein.
- **Einziger Admin, Handy und Codes weg:** Das geht nur auf dem Server. Der Befehl steht in [docs/operations.md](../operations.md) unter „Der einzige Admin hat Handy und Wiederherstellungscodes verloren“. Auf einer Installation mit `ovctl` rufst Du `docker compose` mit `--project-directory deploy -f deploy/compose.yml --env-file deploy/.env` auf.
- **Passwort vergessen:** Das kann OpenVerein noch nicht. Es gibt keinen Link zum Zurücksetzen und keine Funktion zum Ändern des Passworts. Ein neuer Einladungslink geht nur für Zugänge, die noch nie ein Passwort gesetzt haben. Bewahrt die Passwörter deshalb im Passwortmanager des Vereins auf.

### 10.9 Anmeldung über das Vereins-Konto (optional)

Hat Euer Verein Konten bei Google Workspace, Microsoft oder Nextcloud, können sich Zugänge damit anmelden. Admins richten das unter **Einstellungen → Sicherheit → „Anmeldung über das Vereins-Konto“** ein: „Issuer“, „Client-ID“, „Client-Secret“, „Bezeichnung auf der Anmeldeseite“, Haken bei „Eingeschaltet“, dann „Speichern“. Die angezeigte Weiterleitungsadresse trägst Du beim Anbieter ein. Neue Zugänge entstehen so nicht. Nur eingeladene Personen melden sich an.

### 10.10 Das Änderungsprotokoll

**Einstellungen → „Protokoll“**: Wer hat wann was geändert. Einträge lassen sich **nicht ändern und nicht löschen**, auch nicht von Admins.

Die Tabelle zeigt „Zeit“, „Wer“, „Was“ und „Details“ (die geänderten Felder mit altem und neuem Wert, soweit sie sich kurz darstellen lassen). Oben rechts filterst Du nach Bereich: „Alles“, „Mitglieder“, „Gruppen“, „Anmeldungen“, „Zugänge“, „Rollen“, „API-Schlüssel“. Es werden 50 Einträge geladen, weitere mit „Ältere laden“.

Gut zu wissen:

- Dafür braucht es das Recht **„Protokoll“**. Die Rolle, die es hat, sieht das Protokoll des ganzen Vereins.
- Hat eine KI oder ein Skript etwas geändert, steht hinter dem Namen „(Agent: …)“ (siehe [Kapitel 6](06-ki-api-und-automatisierung.md)).
- Führungszeugnis-Ereignisse erscheinen nur für Zugänge, die „Führungszeugnisse“ für den ganzen Verein lesen dürfen.
- Inhalte werden nicht mitgeschrieben: keine Notizen zu Führungszeugnissen, keine Dateiinhalte, keine Passwörter.
- Buchungen stehen zusätzlich im Journal, mit Namen in der Buchung ([Kapitel 5](05-buchhaltung-und-spenden.md), 5.5).
- Einzeln herunterladen lässt sich das Protokoll in der Oberfläche nicht. Der Gesamtexport **enthält es vollständig** (`data/audit_event.csv` und `.jsonl`); denk daran, bevor Du ihn weitergibst. Über die API geht es auch (`/api/v1/audit-events`). Die Einträge zu **einer Person** stehen in deren Datenblatt nach Art. 15 DSGVO ([Kapitel 2](02-mitglieder-und-vereinsleben.md), 9.2).

---

## 11. Für KI-Assistenten und Skripte

Alles in dieser Anleitung geht auch über die API. Die Beschreibung steht unter `https://<Deine Domain>/api/docs`, das OpenAPI-Dokument unter `/api/v1/openapi.json`.

Für dieses Kapitel wichtig:

| Aufgabe | Endpunkt |
|---|---|
| Vereinsdaten lesen und ändern | `GET`/`PATCH /api/v1/organization` (mit `If-Match`) |
| Test-E-Mail | `POST /api/v1/mail/test` |
| Probelauf Import | `POST /api/v1/imports/members/preview` mit `content`, `matchKey` (`number`, `email`, `name_birth`), optional `mapping` |
| Import ausführen | `POST /api/v1/imports/members` mit denselben Angaben und dem `planHash` aus dem Probelauf |
| Import zurücknehmen | `POST /api/v1/imports/<id>/rollback` |
| Zugang anlegen | `POST /api/v1/users` (nur angemeldete Personen, nicht per API-Schlüssel) |

Claude Code verbindest Du über den MCP-Server unter `https://<Deine Domain>/mcp`. Die Anleitung steht in der [README](../../README.md) unter „Mit Claude Code verbinden“. Der Agent sieht und darf nur, was Du selbst siehst und darfst.


---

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


---

# 3. Beiträge, Rechnungen, Angebote und Mahnwesen

Dieses Kapitel zeigt, wie Du in OpenVerein Beiträge festlegst, Beitragsrechnungen erstellst, einzelne Rechnungen und Angebote schreibst, Zahlungen von Hand erfasst und mahnst.

Kontoauszüge, den Abgleich von Zahlungen und Lastschriften (SEPA) findest Du in Kapitel `04-bank-und-sepa.md`.

So liest Du die Anleitung:

- Wörter in „Anführungszeichen“ sind Beschriftungen in OpenVerein, genau so, wie sie auf dem Bildschirm stehen.
- „Menü → Seite → „Knopf““ ist der Klickweg. Das Menü ist die Leiste links (auf dem Handy hinter dem Menü-Symbol oben links).
- Geldbeträge rechnet OpenVerein immer auf den Cent genau. Ein Datum gibst Du als Tag.Monat.Jahr ein.

## Bevor Du anfängst

- **Rechte:** Deine Rolle (Einstellungen → „Rollen“) braucht bei „Beiträge“ die Stufe „Schreiben“. Für Beitragsläufe brauchst Du „Schreiben“ bei „Beiträge“ und bei „Rechnungen“. Für den Versand per E-Mail zusätzlich „Schreiben“ bei „Kommunikation“.
- **Zweiter Faktor:** Für Finanzdaten fragt OpenVerein nach dem zweiten Faktor. Richte ihn unter Einstellungen → „Sicherheit“ ein.
- **Briefkopf und Bankverbindung:** Einstellungen → „Verein“ → Abschnitt „Briefkopf und Bankverbindung“. Die Angaben stehen auf jeder Rechnung. Mit IBAN druckt OpenVerein einen GiroCode auf die Rechnung.
- **Zahlungsziel:** Einstellungen → „Verein“ → Abschnitt „Rechnungen“ → „Zahlungsziel“ in „Tage nach Rechnungsdatum“. Es gilt, wenn Du bei einer Rechnung kein „Fällig am“ einträgst.

Felder in den Einstellungen speichern sich, sobald Du das Feld verlässt.

---

## 1. Beitragsarten

Eine Beitragsart ist ein Eintrag aus Eurer Beitragsordnung, zum Beispiel „Erwachsene, 120 € jährlich“.

### Beitragsart anlegen

1. Menü → „Beiträge“ → Reiter „Beitragsarten“ → „Beitragsart anlegen“.
2. Trag ein:
   - „Name“, zum Beispiel „Erwachsene“.
   - „Betrag je Zeitraum“.
   - „Zeitraum“: „monatlich“, „vierteljährlich“, „halbjährlich“, „jährlich“, „alle 2 Jahre“ oder „einmalig“.
   - „Gültig ab“: ab wann dieser Preis gilt. Vorgabe ist der 1. Januar des laufenden Jahres.
   - „Aufnahmegebühr (einmalig)“: optional. Sie wird einmal berechnet, mit dem ersten Zeitraum der Zuordnung.
   - „Zeiträume“:
     - „am Kalender ausgerichtet (Quartal, Jahr …)“: Ein jährlicher Beitrag läuft vom 1.1. bis 31.12.
     - „ab Eintritt gezählt“: Ein jährlicher Beitrag läuft zum Beispiel vom 15.3. bis 14.3.
   - „Bei Eintritt im Zeitraum“:
     - „anteilig nach Monaten“: Wer im Zeitraum eintritt oder austritt, zahlt nur die angefangenen Monate.
     - „voller Betrag“: Es gilt immer der volle Betrag des Zeitraums.
   - „Altersstufen (optional)“: siehe unten.
3. „Anlegen“.

Andere Zeiträume (zum Beispiel alle 4 Monate) gehen nur über die API (1 bis 60 Monate). In der Oberfläche gibt es nur die sechs genannten.

**Beispiel anteilig:** Jahresbeitrag 120 €, am Kalender ausgerichtet, „anteilig nach Monaten“. Ein Mitglied tritt am 15. März ein. Es zahlt März bis Dezember, also 10 von 12 Monaten: 100 €. Ein angefangener Monat zählt voll.

### Altersstufen

Mit Altersstufen brauchst Du keine eigene Beitragsart für Kinder und Jugendliche.

1. In der Beitragsart (beim Anlegen oder bei „Neuer Preis ab Datum“) auf „Altersstufe hinzufügen“ klicken.
2. Trag ein: „bis [Alter] Jahre [Betrag]“, zum Beispiel „bis 17 Jahre 60,00 €“.
3. Weitere Stufen in aufsteigender Reihenfolge. Höchstens 10.

So rechnet OpenVerein:

- Es zählt das Alter am ersten Tag jedes Zeitraums.
- Wer älter ist als die letzte Stufe, zahlt den „Betrag je Zeitraum“.
- Ohne Geburtsdatum im Mitglied gilt der normale Betrag.
- Ein individueller Betrag im Mitglied geht immer vor.

Beispiel: Monatsbeitrag, Stufe „bis 17 Jahre“. Ein Mitglied wird am 15. März 18. Januar bis März zahlt es den Jugendbetrag, ab April den Erwachsenenbetrag. Bei einem Jahresbeitrag zählt das Alter am 1. Januar.

### Beitragsart ansehen und ändern

1. Menü → „Beiträge“ → Beitragsart in der Liste anklicken. Rechts öffnet sich die Beitragsart.
2. Dort siehst Du:
   - „Name“: zum Ändern anklicken.
   - „Positionstext“: der Text der Rechnungsposition. Platzhalter: `{plan}` (Name), `{period_start}` (Beginn), `{period_end}` (Ende), `{member_number}` (Mitgliedsnummer). Vorgabe: `{plan} {period_start}–{period_end}`. Achtung: Hier gilt eine geschweifte Klammer, bei den Rechnungstexten sind es zwei.
   - „Mitglieder“: wie viele Mitglieder die Beitragsart heute haben.
   - „Preise“: alle Preise mit „ab“-Datum.

### Preis ändern (Beitragserhöhung)

Ein Preis wird nie überschrieben. Du legst einen neuen Preis ab einem Datum an.

1. Menü → „Beiträge“ → Beitragsart anklicken → „Neuer Preis ab Datum“.
2. Neuen „Betrag je Zeitraum“ und „Gültig ab“ eintragen. Die übrigen Felder sind mit dem aktuellen Preis vorausgefüllt.
3. „Preis speichern“.

Was dann gilt:

- Bereits abgerechnete Zeiträume behalten ihren Preis.
- Liegt „Gültig ab“ in einem schon abgerechneten Zeitraum, lehnt OpenVerein ab: „Bis … ist bereits abgerechnet. Ein neuer Preis gilt frühestens ab dem Tag danach.“
- Bei „anteilig nach Monaten“ teilt OpenVerein einen Zeitraum am Monat der Änderung. Beginnt der Preis mitten im Monat, gilt er ab dem nächsten Monatsersten.
- Bei „voller Betrag“ gilt der neue Preis ab dem nächsten Zeitraum.

### Beitragsart stilllegen oder löschen

- „Stilllegen“: Die Beitragsart kann nicht mehr neu zugeordnet werden. Bestehende Zuordnungen laufen weiter. „Wieder aktivieren“ macht das rückgängig. Stillgelegte siehst Du mit dem Häkchen „Stillgelegte zeigen“.
- „Löschen“: nur sichtbar, wenn kein Mitglied die Beitragsart hat. Wurde sie je zugeordnet, lehnt OpenVerein ab. Leg sie dann still.

---

## 2. Beiträge den Mitgliedern zuordnen

### Beitrag zuordnen

1. Menü → „Mitglieder“ → Mitglied anklicken.
2. Im Mitglied zum Abschnitt „Beiträge“ scrollen → „Beitrag zuordnen“.
3. Trag ein:
   - „Beitragsart“.
   - „ab“: Beginn. Vorgabe ist das Eintrittsdatum.
   - „Art“: „Hauptbeitrag“ oder „Zusatzbeitrag (z. B. Abteilung)“. Ein Mitglied hat zu jedem Zeitpunkt genau einen Hauptbeitrag und beliebig viele Zusatzbeiträge.
   - „Individueller Betrag (optional)“: zum Beispiel eine Ermäßigung.
   - „Grund für den individuellen Betrag“: Pflicht, wenn Du einen individuellen Betrag einträgst.
4. „Zuordnen“.

Hat das Mitglied schon einen Hauptbeitrag, meldet OpenVerein: „Das Mitglied hat in diesem Zeitraum schon einen Hauptbeitrag. Beende ihn zuerst.“

### Zuordnung beenden

1. Im Mitglied → Abschnitt „Beiträge“ → bei der Zuordnung „Beenden“.
2. Das Ende ist immer der heutige Tag.

Ist schon über heute hinaus abgerechnet (zum Beispiel der ganze Jahresbeitrag), lehnt OpenVerein ab: „Bis … ist bereits abgerechnet. Storniere die Rechnung, um früher zu beenden.“

Ein anderes Enddatum als heute kannst Du in der Oberfläche noch nicht wählen. Über die API geht es: `PATCH /api/v1/fee-assignments/{id}` mit `validTo`.

### Zahlungsart je Mitglied

1. Im Mitglied → Abschnitt „Beiträge“ → „Zahlungsart“.
2. Wähle: „Nicht festgelegt“, „Lastschrift“, „Überweisung“ oder „Bar“. Die Auswahl speichert sofort.

Was die Zahlungsart bewirkt:

- **Lastschrift:** Die Rechnung kündigt den Einzug an (Betrag, frühester Termin, Mandatsreferenz, Gläubiger-ID). Dafür braucht das Mitglied ein aktives SEPA-Mandat ([Kapitel 4](04-bank-und-sepa.md)). Ohne Mandat steht auf der Rechnung, dass eingezogen wird, sobald das Mandat vorliegt.
- **Überweisung:** Die Rechnung nennt IBAN, Zahlungsfrist und Verwendungszweck und trägt einen GiroCode.
- **Bar:** Auf der Rechnung steht derselbe Zahlungshinweis wie bei Überweisung.
- **Nicht festgelegt:** Der Beitragslauf warnt: „Keine Zahlungsart festgelegt.“

### Beitragsrechner

Im Mitglied → Abschnitt „Beiträge“ steht der „Beitragsrechner“. Er zeigt, was das Mitglied bis zu einem Datum noch zahlen müsste, mit Erklärung je Zeile. Er bucht nichts.

1. Bei „noch nicht berechnet bis“ ein Datum wählen.
2. Jede Zeile zeigt Zeitraum, Betrag und „wie berechnet“, zum Beispiel „120,00 € je 12 Monate, anteilig 10 von 12 Monaten“.

Darunter stehen die letzten Rechnungen des Mitglieds.

---

## 3. Haushalte und Familienrabatt

Ein Haushalt bekommt eine gemeinsame Beitragsrechnung an die zahlende Person.

### Haushalt anlegen

1. Menü → „Mitglieder“ → oben „Haushalte“ → „Haushalt anlegen“.
2. „Name“ eintragen, zum Beispiel „Familie Becker“.
3. Bei „Mitglied hinzufügen“ mindestens zwei Buchstaben des Namens oder die Nummer tippen → „wählen“. Für jedes Mitglied wiederholen.
4. Beim Mitglied, das zahlt, den Punkt „zahlt“ setzen.
5. „Anlegen“.

Ein Mitglied kann nur in einem Haushalt sein.

### Mögliche Haushalte finden

Unter „Haushalte“ steht der Abschnitt **„Mögliche Haushalte“**. Dort stehen aktive Mitglieder, die per Lastschrift von **demselben Konto** zahlen — meist eine Familie. Zu jeder Gruppe siehst Du, auf wen das Konto läuft und auf welche vier Ziffern die IBAN endet. Die ganze IBAN steht dort nicht.

- **„Zusammenfassen“**: legt den Haushalt mit allen Genannten an, mit dem Kontoinhaber als zahlender Person, und öffnet ihn gleich. Den Namen bildet OpenVerein aus dem Kontoinhaber („Familie Becker“); Name und Rabatt lassen sich dort ändern.
- **„Zu Familie … hinzufügen“**: steht da, wenn auf das Konto schon ein Haushalt lautet. Dann wird nicht ein zweiter danebengestellt, sondern die fehlenden Mitglieder werden nachgetragen — das ist der Fall, wenn ein Geschwisterkind später dazukommt. Genannt sind die, die dazukommen; der Haushalt steht als Begründung dabei.
- **„Nicht zusammen“**: lässt die Gruppe verschwinden. Kommt später ein weiteres Mitglied auf dasselbe Konto, fragt OpenVerein noch einmal — es ist dann eine andere Gruppe.

Zugeordnet wird nie von selbst: Ein Konto können sich auch Leute teilen, die keine Familie sind, etwa eine Betreuerin, die für ein Kind zahlt.

Führen die Mitglieder eines Kontos in **zwei verschiedene** Haushalte, schweigt der Vorschlag: Wohin die Übrigen gehören, ist dann nicht zu entscheiden.

Der Abschnitt erscheint nur, wenn es etwas vorzuschlagen gibt, und nur mit Schreibrecht für Mitglieder. Zu sehen bekommt ihn, wer die IBAN auch sonst sehen darf: SEPA-Leserecht für den ganzen Verein, die IBAN nicht gesperrt und ein eingerichteter zweiter Faktor. Schon die Treffer würden sonst verraten, wer von welchem Konto zahlt. Wer überweist, taucht hier nicht auf; dann hilft nur die Suche von Hand.

### Familienrabatt festlegen

1. Menü → „Mitglieder“ → „Haushalte“ → Haushalt anklicken.
2. Abschnitt „Familienrabatt“ → „Regel“ wählen:
   - „Prozent-Rabatt“: „Ab dem … Mitglied“ und „Rabatt in %“. Der teuerste Beitrag zahlt voll. Ab dem genannten Mitglied (nach Beitragshöhe sortiert) gibt es den Rabatt.
   - „Höchstbetrag“: „Höchstbetrag je Beitragslauf“. Was darüber liegt, entfällt.
   - „Kinder frei“: „Ab dem … Kind“. Kinder sind Mitglieder unter 18. Gezählt wird vom ältesten Kind an. Ab dem genannten Kind zahlen die jüngeren nichts.
   - „Kein Rabatt“.
3. „Gilt ab“ wählen → „Regel speichern“.

Eine Regel gilt bis zur nächsten Regel. Die alten Regeln bleiben in der Liste sichtbar.

### Festen Paar- oder Familienbeitrag zuordnen

1. Unter **Beiträge → Beitragsarten** eine wiederkehrende Beitragsart anlegen und die Mindestzahl der Haushaltsmitglieder eintragen. Für einen Partnertarif mit genau zwei Mitgliedern trägst Du bei Mindest- und Höchstzahl jeweils 2 ein.
2. Unter **Mitglieder → Haushalte** den Haushalt mit seinen Mitgliedern und einem zahlenden Mitglied anlegen.
3. Im Haushalt den Tarif und das Datum unter **Haushaltstarif** wählen. Prüfe die betroffenen Hauptbeiträge und bestätige den Wechsel.

Die bisherigen Hauptbeiträge enden vor dem Stichtag. Bereits abgerechnete Zeiträume dürfen sich mit dem neuen Tarif nicht überschneiden. Der Tarif bringt genau einen Hauptbetrag auf die gemeinsame Rechnung. Zusatzbeiträge bleiben erhalten. Einen neuen Preis pflegst Du bei der Beitragsart. Die Vorschau weist darauf hin, wenn die Mindestzahl oder das zahlende Mitglied für einen Zeitraum fehlt.

Wenn ein Aufnahmeformular den Haushaltstarif anbietet, kann man sich gemeinsam neu anmelden oder den Anschluss an ein bestehendes Mitglied beantragen. Beim Anschluss wählt die Geschäftsstelle die vorhandene Mitgliedschaft bei der Aufnahme aus. Bei einer gemeinsamen Anmeldung ist die zuerst eingetragene volljährige Person für die Zahlung zuständig.

### Haushalt ändern

- „zahlt künftig“: eine andere Person zahlt ab jetzt.
- „entfernen“: Mitglied aus dem Haushalt nehmen. Die zahlende Person kannst Du erst entfernen, wenn jemand anderes zahlt.
- „Haushalt auflösen …“ → „Auflösen“: Die Mitglieder bekommen wieder eigene Rechnungen.

### Wie der Haushalt bezahlt

- Hat die zahlende Person ein aktives SEPA-Mandat, wird die Haushaltsrechnung per Lastschrift eingezogen.
- Sonst gilt die Zahlungsart der zahlenden Person. Steht dort „Lastschrift“ ohne Mandat, wird es eine Überweisung.

---

## 4. Beitragslauf und Dokumente

Unter **Einstellungen → Verein → Dokumente bei Beitragsläufen** wählst Du je Zahlungsart eine Vorgabe. Anfangs ist überall „Rechnung“ eingestellt. Eine Vorschau übernimmt die Vorgaben beim Erstellen. Änderungen in „Dokumente für diesen Lauf“ gelten nur für diesen Lauf.

- Die Rechnung nutzt den bisherigen Nummernkreis. Für Leistungen außerhalb des ideellen Bereichs brauchst Du weiterhin eine Rechnung.
- Die Beitragsmitteilung enthält die Positionen, Fälligkeit und Zahlungsinformationen. Bei Lastschrift kündigst Du den Einzug zusätzlich an.
- Die SEPA-Lastschriftankündigung nennt einen festen Einzugstermin. Prüfe das Mandat, beide Anschriften und die Gläubiger-ID.
- „Kein externes Dokument“ erzeugt bei positivem Betrag eine Forderung ohne PDF. Du findest sie unter „Rechnungen“ mit einer Referenz, die mit B- beginnt. Dort kannst Du wie gewohnt Zahlungen erfassen, mahnen und stornieren.

### Versand und Einzug

Plane für eine Ankündigung normalerweise 14 Kalendertage ab Versand ein. Eine andere Frist setzt eine entsprechende Vereinbarung voraus. Die Vorschau plant ab heute drei zusätzliche Kalendertage für Buchung und Versand ein und verschiebt den Einzug gegebenenfalls auf den nächsten Bankarbeitstag. Beachte zusätzlich den Vorlauf Deiner Bank. Ein PDF-Download bestätigt keinen Versand. Bei E-Mail zählt der erfolgreiche Versand durch den Mailserver. Für einen Brief oder eine anderweitige Ankündigung öffne **Bank → Lastschriften → Externen Versand bestätigen**. Trage tatsächlichen Versandtag und angekündigten Einzugstag ein. Prüfe vorher Betrag, Mandat und Gläubiger-ID. Nach Teilzahlung, Rücklastschrift oder Terminänderung musst Du die aktuellen Daten erneut ankündigen und den neuen Versand dort bestätigen.

Bei mehreren offenen Ankündigungen kannst Du unter „Externen Versand gesammelt bestätigen“ alle Posten mit demselben Versand- und Einzugstag auswählen. Prüfe die Beträge und Mandatsreferenzen. Scheitert eine Prüfung, bleibt die gesamte Auswahl unbestätigt.

Beim E-Mail-Versand listet OpenVerein Ankündigungen mit zu kurzem Vorlauf separat auf. Die übrigen Dokumente werden weiter verschickt. Mahnungen nutzen auch ohne Rechnung Deine Mahnvorlage. Prüfe vor dem Versand, ob der Text auf einen Rechnungsanhang verweist. Über „E-Mail anpassen“ kannst Du ihn für diesen Versand ändern.

Gib bei Überweisungen die vollständige B-Referenz als Verwendungszweck an. Bei passendem offenen Betrag kann OpenVerein die Zahlung automatisch zuordnen. Bei Teilzahlungen erhältst Du einen Vorschlag.

Ein Beitragslauf rechnet alle Zeiträume ab, die bis zu einem Stichtag beginnen. Du siehst immer zuerst eine Vorschau. Gebucht wird erst, wenn Du bestätigst.

### Vorschau erstellen

1. Menü → „Beiträge“ → Reiter „Beitragsläufe“.
2. Im Kasten „Neuer Beitragslauf“:
   - „Abrechnen bis (Stichtag)“: Vorgabe ist der 31.12. des laufenden Jahres.
   - „Mitglieder“: „Alle“ oder „nur [Gruppe]“.
   - „Rechnungsdatum“: Vorgabe heute.
   - „Fällig am“: leer lassen, dann gilt das Zahlungsziel aus den Einstellungen.
3. „Vorschau erstellen“.

### Vorschau prüfen

Oben stehen „Mitglieder“, „Positionen“, „davon Nachberechnung“ und „Summe“.

Prüf diese Teile:

- **„Hinweise“:** zum Beispiel „Keine Zahlungsart festgelegt.“, „Lastschrift gewählt, aber kein aktives SEPA-Mandat.“, „Betrag 0 €: es wird keine Rechnung erstellt.“ oder „Gekündigt zum …“. Ein Klick auf den Namen öffnet das Mitglied.
- **„Haushalte“:** eine Forderung je Haushalt an die zahlende Person, mit dem Familienrabatt als eigener Position.
- **Tabelle:** „Mitglied“, „Position“, „Wie berechnet“, „Betrag“. Das Schild „Nachberechnung“ steht bei Zeiträumen, die schon vorbei sind, zum Beispiel wenn ein Mitglied rückwirkend eingetragen wurde.
- Hat ein Mitglied mehrere Positionen, etwa zwei Beitragsjahre, stehen sie zusammen. Darunter folgt „Summe <Name> (… Positionen)“ mit dem Betrag der Positionen, die berechnet werden. Bei Haushalten kommt diese Summe auf die gemeinsame Rechnung der zahlenden Person.
- Unter der Tabelle: „… weitere Mitglieder sind bis zum Stichtag schon abgerechnet“.

Einzelne Positionen nicht berechnen: Häkchen vor der Position entfernen. Abgewählte Positionen tauchen im nächsten Lauf wieder auf.

Ein Mitglied mit 0 € (zum Beispiel ein Ehrenmitglied) erhält kein Dokument. Der Zeitraum bleibt für spätere Läufe offen.

### Buchen

Prüfe die Anzahl je Dokumentenart und die Gesamtsumme. Bestätige mit „ausstellen“ oder „buchen“. Über „Rechnungen ansehen“ oder „Forderungen ansehen“ kommst Du zu den Posten und den gespeicherten PDFs.

Hat sich seit der Vorschau etwas geändert (Beitrag, Mitglied, Haushalt), meldet OpenVerein „Daten haben sich seit der Vorschau geändert.“ Dann:

1. „Vorschau verwerfen“.
2. Eine neue Vorschau erstellen.

### Lauf wiederholen

Du kannst einen Lauf jederzeit wiederholen, zum Beispiel für neue Mitglieder. Ein Zeitraum wird nie zweimal abgerechnet. Der neue Lauf enthält nur, was noch fehlt.

### E-Mail-Vorlagen für den Beitragslauf

Öffne **Einstellungen → E-Mail → Texte**. Bei „Beitragsmitteilung“ und „SEPA-Lastschriftankündigung“ kannst Du jeweils unter „Bearbeiten“ den Betreff und den formatierten Text anpassen. Die Vorschau zeigt beide mit Beispieldaten. „Auf Standard zurücksetzen“ entfernt die eigene Fassung.

Beide Vorlagen unterstützen unter anderem `{{beitragsreferenz}}`, `{{beitragszeitraum}}`, `{{betrag}}` und `{{faellig}}`. Die Ankündigung kennt außerdem `{{einzugsdatum}}`, `{{mandatsreferenz}}` und `{{glaeubiger_id}}`. Nutze für den Abbuchungstag das Einzugsdatum, denn es kann von der Fälligkeit abweichen.

Beim Einzel- und Sammelversand wählt OpenVerein den Text passend zum jeweiligen PDF. Änderungen gelten für künftig eingereihte Nachrichten. Die separate Vorabankündigung zu einer bereits ausgestellten Rechnung hat eine eigene Vorlage.

### Dokumente verschicken

1. Im gebuchten Lauf → „Per E-Mail verschicken“.
2. „Alle Dokumente dieses Laufs per E-Mail senden?“ → „Ja, senden“.
3. OpenVerein meldet, wie viele E-Mails unterwegs sind. „Zustellung“ zeigt den Stand je Empfänger.
4. Darunter steht „Als Brief drucken:“ mit allen, die keine E-Mail bekommen. Der Grund steht in Klammern: „bevorzugt Brief“, „keine E-Mail-Adresse“ oder „Adresse unzustellbar“.
5. „Alle … Briefe als ein PDF“: eine Druckdatei, nach Postleitzahl sortiert, für beidseitigen Druck.

Gut zu wissen:

- Jede E-Mail enthält das gewählte PDF. Posten ohne Dokument werden übersprungen. Für einen erneuten Versand öffne den einzelnen Posten und wähle nach der Versandprüfung „Erneut senden“. Bei E-Rechnungs-Empfängern hängt zusätzlich die XRechnung an.
- Ob jemand Briefe will, steht im Mitglied bei „Post per“: „E-Mail“, „Brief“ oder „Keine Post“. Bei „Keine Post“ mit E-Mail-Adresse geht die Rechnung trotzdem per E-Mail.
- Den Text der E-Mail änderst Du unter Einstellungen → „E-Mail“ → Abschnitt „Texte“ → beim Rechnungstext „Bearbeiten“.
- Schickst Du noch einmal, lässt OpenVerein Rechnungen aus, die schon per E-Mail gingen: „… schon früher per E-Mail verschickt, diesmal ausgelassen.“ Ein zweites Mal verschicken geht in der Oberfläche noch nicht.

### Lauf aufheben

1. Im gebuchten Lauf → „Lauf aufheben“.
2. „Alle Rechnungen dieses Laufs stornieren?“ → „Ja, aufheben“.

OpenVerein erstellt für jede Rechnung eine Stornorechnung. Die Zeiträume werden wieder frei. Das geht nur mit einem Zugang für den ganzen Verein. Ist auf eine Rechnung schon eine Zahlung gebucht, bricht OpenVerein ab. Nimm die Zahlung zuerst zurück (siehe Abschnitt 7).

### Automatische Vorschau

OpenVerein kann einmal im Monat die Vorschau für Dich erstellen und Dir den Link per E-Mail schicken. Gebucht wird erst, wenn Du bestätigst.

1. Menü → „Beiträge“ → „Beitragsläufe“ → Abschnitt „Automatische Vorschau“.
2. „Am [Tag] jeden Monats, alle Zeiträume, die in den nächsten [Anzahl] Tagen beginnen“ ausfüllen. Tag 1 bis 28.
3. „Speichern“. Danach steht dort „Eingeschaltet: am … jeden Monats, eingerichtet von …“.
4. Ausschalten: Tag „nie“ wählen → „Speichern“.

Die Vorschau läuft mit Deinen Rechten und geht an Deine E-Mail-Adresse. Das geht nur mit einem persönlichen Zugang. Ist Dein Zugang nicht mehr aktiv, entfällt die Vorschau. Das steht dann im Protokoll (Einstellungen → „Protokoll“).

---

## 5. Einzelne Rechnungen

Für alles außer Beiträgen: Hallenmiete, Trikots, Kursgebühren.

### Rechnung schreiben

1. Menü → „Rechnungen“ → „Rechnung schreiben“.
2. Wähle „Mitglied“ und suche nach mindestens zwei Buchstaben oder der Nummer. Für externe Empfänger wählst Du „Kontakt“ und dann einen aktiven Kontakt. Beim Ausstellen übernimmt die Rechnung die abweichende Rechnungsanschrift, falls eine hinterlegt ist, sonst die normale Anschrift.
3. „Art“: „Rechnung“ oder „Gutschrift“.
4. „Fällig am“: leer lassen, dann gilt das Zahlungsziel.
5. „Text über den Positionen (optional)“: leer lassen, dann gilt der Standardtext.
6. „Positionen“: je Zeile Beschreibung, Menge, Einzelpreis und Umsatzsteuer (0 %, 7 % oder 19 %).
   - „Position hinzufügen“ für eine weitere Zeile.
   - „Artikel einfügen …“ übernimmt einen Artikel aus dem Katalog (siehe unten).
   - „Preise inkl. USt“ oder „Preise zzgl. USt“: gilt für alle Zeilen.
7. „Text unter den Positionen (optional)“.
8. „Ausstellen“ oder „Als Entwurf speichern“.

Rechnungen gehen nur an Personen, die in OpenVerein als Mitglied angelegt sind. Eine Firma legst Du beim Anlegen des Mitglieds als „Firma oder Verein“ an.

### Netto oder brutto

- „Preise inkl. USt“: Du gibst den Endpreis ein.
- „Preise zzgl. USt“: Du gibst den Nettopreis ein. OpenVerein speichert den Bruttopreis, auf den Cent gerundet. Beispiel: 42,02 € netto bei 19 % werden 50,00 €.
- Ergibt die Umrechnung bei großen Mengen einen anderen Betrag, meldet OpenVerein: „Bitte den Bruttopreis eingeben.“
- Artikel aus dem Katalog bleiben immer brutto, auch bei „Preise zzgl. USt“.
- Ist der Verein Kleinunternehmer (Einstellungen → „Verein“ → „Steuer und E-Rechnung“ → „Kleinunternehmer“), müssen alle Positionen 0 % haben.

### Standardtexte und Platzhalter

1. Einstellungen → „Verein“ → Abschnitt „Rechnungen“ → „Standardtexte“.
2. „Über den Positionen“ und „Unter den Positionen“ ausfüllen.

Platzhalter:

| Platzhalter | wird zu |
|---|---|
| `{{vorname}}` | Vorname (bei Firmen der Firmenname) |
| `{{name}}` | voller Name |
| `{{mitgliedsnummer}}` | Mitgliedsnummer |
| `{{rechnungsnummer}}` | Rechnungsnummer |
| `{{betrag}}` | Rechnungsbetrag |
| `{{faellig}}` | Fälligkeitsdatum |
| `{{verein}}` | Name des Vereins |

Beispiel: „Bitte zahle {{betrag}} bis {{faellig}}.“ wird zu „Bitte zahle 50,00 € bis 01.07.2026.“

Regeln:

- Die Standardtexte gelten für jede Rechnung ohne eigenen Text, auch im Beitragslauf.
- Gutschriften und Stornorechnungen bekommen keine Standardtexte.
- Die Platzhalter werden beim Ausstellen gefüllt. Danach ändert sich der Text nicht mehr, auch wenn Du den Standardtext später änderst.

### Rechnungsnummern

1. Einstellungen → „Verein“ → Abschnitt „Rechnungen“ → „Rechnungsnummern“ und „Stornonummern“.
2. Vorgabe: `R-{YYYY}-{seq:5}` (zum Beispiel R-2026-00001) und `S-{YYYY}-{seq:5}` für Stornorechnungen.

- `{YYYY}` ist das Jahr des Rechnungsdatums. Mit `{YYYY}` beginnt die Zählung jedes Jahr neu.
- `{seq:5}` ist die laufende Nummer, fünfstellig.
- Die Nummer entsteht erst beim Ausstellen. Entwürfe haben keine Nummer und stehen in der Liste als „Entwurf“.
- Nummern sind lückenlos.

### Entwurf ausstellen

1. Menü → „Rechnungen“ → Ansicht „Entwürfe“ → Entwurf anklicken.
2. „Ausstellen“. Oder „Entwurf löschen“.

Einen Entwurf ändern kannst Du in der Oberfläche noch nicht. Lösch ihn und schreib ihn neu. Über die API geht es mit `PATCH /api/v1/invoices/{id}`.

Nach dem Ausstellen:

- Die Rechnung ist unveränderlich. Anschrift und Briefkopf werden eingefroren.
- „PDF“ lädt die Rechnung. Das PDF ist bei jedem Download dieselbe Datei.
- „Per E-Mail senden“ → „Jetzt senden?“ → „Ja, senden“ schickt sie mit PDF. Wer Briefe bevorzugt oder keine E-Mail hat, erscheint unter „Als Brief drucken“ mit „Brief als PDF“.

### Rechnungen finden

Menü → „Rechnungen“. Oben wählst Du die Ansicht: „Offen“, „Überfällig“, „Entwürfe“, „Bezahlt“ oder „Alle“. Das Suchfeld findet „Nummer oder Name“. Über der Tabelle stehen Anzahl, Summe und der offene Betrag.

### Stornieren

Eine ausgestellte Rechnung korrigierst Du mit einer Stornorechnung.

1. Rechnung anklicken → „Stornieren“.
2. „Stornorechnung erstellen“.

Was passiert:

- OpenVerein erstellt eine Stornorechnung mit eigener Nummer und denselben Positionen.
- Die alte Rechnung bleibt sichtbar und hat den Status „Storniert“.
- Bei Beitragsrechnungen werden die Zeiträume wieder frei. Der nächste Beitragslauf rechnet sie neu ab.

OpenVerein lehnt ab, wenn:

- schon eine Zahlung gebucht ist: „Buche sie zuerst zurück, dann kannst Du stornieren.“
- die Rechnung ausgebucht ist: „Nimm die Ausbuchung zuerst zurück, dann kannst Du stornieren.“
- die Rechnung in einem laufenden Lastschrifteinzug steckt.
- es eine Gutschrift ist: „Eine Gutschrift wird nicht storniert.“ Stell stattdessen eine Rechnung über den Betrag aus.

### Gutschriften

Eine Gutschrift ist Geld, das der Verein zurückzahlt.

1. Menü → „Rechnungen“ → „Rechnung schreiben“ → „Art“: „Gutschrift“.
2. Positionen mit positivem Betrag eintragen → „Ausstellen“.

Auf dem PDF steht „Wir erstatten Dir …“. Zahlst Du bar oder per Hand-Überweisung zurück, trägst Du das in der Gutschrift mit „Zahlung erfassen“ ein (Abschnitt 7). Eine Sammelüberweisung für Gutschriften steht in [Kapitel 4](04-bank-und-sepa.md).

### Artikelkatalog

Für Positionen, die oft vorkommen.

1. Menü → „Rechnungen“ → Reiter „Artikel“.
2. „Bezeichnung“, „Preis“ (brutto) und „Umsatzsteuer“ eintragen → „Anlegen“.
3. Beim Rechnung schreiben unter „Artikel einfügen …“ auswählen. Die Rechnung übernimmt Text und Preis.

- Eine leere erste Zeile wird ersetzt. Sonst kommt der Artikel als neue Zeile dazu.
- „Archivieren“ blendet den Artikel bei „Artikel einfügen …“ aus. „Wiederherstellen“ holt ihn zurück.
- Namen oder Preis eines Artikels ändern geht in der Oberfläche noch nicht. Archivier ihn und leg einen neuen an.
- Ausgestellte Rechnungen ändern sich nie, wenn Du einen Artikel änderst.

---

## 6. Angebote

Zum Beispiel für die Vermietung des Vereinsheims. Ein Angebot ist keine Forderung und wird nicht gebucht.

### Angebot schreiben

1. Menü → „Rechnungen“ → Reiter „Angebote“ → „Angebot schreiben“.
2. „An (Mitglied suchen)“ → „wählen“.
3. „Gültig bis“: leer lassen, dann gilt es 30 Tage ab Ausstellung.
4. Texte und Positionen wie bei einer Rechnung.
5. „Ausstellen“ oder „Als Entwurf speichern“.

Beim Ausstellen bekommt das Angebot eine eigene Nummer (Vorgabe `A-{YYYY}-{seq:4}`) und ein festes PDF. Der Status ist dann „Verschickt“.

Wichtig: OpenVerein verschickt Angebote nicht. Lade das Angebot mit „PDF“ herunter und schick es selbst. Das Nummernmuster für Angebote lässt sich in der Oberfläche noch nicht ändern.

### Status eines Angebots

| Status | Bedeutung |
|---|---|
| „Entwurf“ | noch nicht ausgestellt, ohne Nummer |
| „Verschickt“ | ausgestellt, wartet auf Antwort |
| „Angenommen“ | Du hast „Angenommen“ geklickt |
| „Abgelehnt“ | Du hast „Abgelehnt“ geklickt |
| „In Rechnung“ | daraus ist eine Rechnung geworden |
| „abgelaufen“ | „Gültig bis“ ist vorbei |

### Aus dem Angebot eine Rechnung machen

1. Menü → „Rechnungen“ → „Angebote“ → Angebot anklicken.
2. Optional „Angenommen“.
3. „In Rechnung umwandeln“.
4. OpenVerein öffnet einen Rechnungsentwurf mit denselben Positionen und dem Text „Zu unserem Angebot …“.
5. „Ausstellen“.

Ein Angebot wird nur einmal zur Rechnung. „Zur Rechnung“ im Angebot führt zu ihr.

---

## 7. Zahlungen von Hand erfassen

Überweisungen ordnest Du am besten über den Kontoauszug zu ([Kapitel 4](04-bank-und-sepa.md)). Von Hand erfasst Du zum Beispiel Barzahlungen.

### Zahlung erfassen

1. Menü → „Rechnungen“ → Rechnung anklicken → „Zahlung erfassen“.
2. Trag ein:
   - „Betrag“: vorausgefüllt mit dem offenen Betrag. Ein Teilbetrag geht auch.
   - „Eingegangen am“.
   - „Art“: „Überweisung“, „bar“ oder „sonstige“.
   - „Notiz“: optional.
3. „Zahlung buchen“.

- Mehr als den offenen Betrag nimmt OpenVerein nicht an: „Der Betrag ist höher als der offene Betrag.“
- Lastschriften erfasst Du nicht von Hand. Sie kommen über den Einzug ([Kapitel 4](04-bank-und-sepa.md)).
- Die Zahlung bucht sich selbst in die Buchhaltung.
- „bar“ geht ins Kassenbuch. Dafür muss unter Buchhaltung → „Einstellungen“ bei „Kasse (Barzahlungen)“ ein Konto gewählt sein. Fehlt es, bucht OpenVerein die Barzahlung nicht in die Buchhaltung.

### Zahlung zurücknehmen

1. Rechnung anklicken → Abschnitt „Zahlungen“.
2. Bei der Zahlung „Zurücknehmen“.

Die Zahlung bleibt durchgestrichen sichtbar. Die Rechnung ist wieder offen.

### Status einer Rechnung

| Status | Bedeutung |
|---|---|
| „Entwurf“ | noch nicht ausgestellt, keine Nummer, änderbar nur über API, löschbar |
| „Offen“ | ausgestellt, noch nichts bezahlt |
| „Überfällig“ | offen oder teilweise bezahlt, „Fällig am“ ist vorbei |
| „Teilweise bezahlt“ | ein Teil ist bezahlt, der Rest ist offen |
| „Bezahlt“ | vollständig bezahlt. Eine Rechnung über 0 € ist sofort bezahlt |
| „Storniert“ | durch eine Stornorechnung aufgehoben |
| „Ausgebucht“ | der offene Rest gilt als uneinbringlich |
| „Ausgestellt“ | nur bei Stornorechnungen: ausgestellt, nichts zu zahlen |

Die Spalte „Art“ zeigt: „Beitragsrechnung“, „Rechnung“, „Gutschrift“, „Stornorechnung“ oder „Mahngebühr“. Gemahnte Rechnungen tragen das Schild „Mahnstufe …“.

---

## 8. E-Rechnung (XRechnung)

### E-Rechnungen schreiben

Firmen und Behörden verlangen oft eine XRechnung.

Einmal für den Verein:

1. Einstellungen → „Verein“ → Abschnitt „Steuer und E-Rechnung“.
2. „USt-IdNr.“ oder „Steuernummer“, „Vereinsregister“, „Ansprechperson“, „Telefon“ ausfüllen.
3. Briefkopf mit Anschrift, E-Mail und IBAN muss vollständig sein.

Für jeden Empfänger:

1. Den Empfänger als Mitglied anlegen und dabei „Firma oder Verein“ wählen. Nur dann zeigt das Mitglied den Abschnitt „E-Rechnung“.
2. Im Mitglied → „E-Rechnung“ → „Format“: „XRechnung“.
3. „Leitweg-ID / Referenz“ und „E-Rechnungsadresse“ eintragen. „USt-IdNr.“ optional.

Was dann passiert:

- Beim Ausstellen erzeugt OpenVerein die XRechnung (Format CII) zusätzlich zum PDF. Das gilt auch im Beitragslauf.
- Fehlen Angaben, stellt OpenVerein nicht aus und nennt sie: „Für die E-Rechnung (XRechnung) an … fehlen Angaben. Es fehlt: …“
- In der Rechnung lädt „XRechnung“ die XML-Datei.
- Beim Versand per E-Mail hängt die XML-Datei an. Ist die E-Rechnungsadresse eine E-Mail-Adresse, geht die E-Mail dorthin.
- Eine Stornorechnung folgt ihrer ursprünglichen Rechnung: War die eine E-Rechnung, ist es der Storno auch.

ZUGFeRD-Rechnungen (PDF mit eingebetteter XML) erstellen: Das kann OpenVerein noch nicht.

### E-Rechnungen empfangen

Eingangsrechnungen von Lieferanten erfasst Du als Beleg:

1. Menü → „Buchhaltung“ → Reiter „Belege“ → „Beleg erfassen“.
2. Die Datei in das Feld ziehen oder „Datei wählen oder fotografieren“. Erlaubt sind PDF, Foto, ZUGFeRD und XRechnung.
3. Bei einer E-Rechnung meldet OpenVerein „E-Rechnung erkannt (CII)“ oder „(UBL)“ und übernimmt Lieferant, Rechnungsnummer, Datum und Beträge.
4. Konten wählen, prüfen → „Speichern“.

Die Datei bleibt unverändert gespeichert. Mehr zu Belegen steht im [Kapitel 5](05-buchhaltung-und-spenden.md).

---

## 9. Mahnwesen

### Mahnstufen

OpenVerein bringt drei Stufen mit:

| Stufe | Name | ab Tagen nach Fälligkeit | Gebühr |
|---|---|---|---|
| 1 | Zahlungserinnerung | 14 | 0 € |
| 2 | 1. Mahnung | 28 | 0 € |
| 3 | 2. Mahnung | 42 | 5,00 € |

Du siehst sie unter Einstellungen → „Verein“ → Abschnitt „Rechnungen“ → „Mahnstufen“. Ändern kannst Du sie in der Oberfläche noch nicht, nur über die API: `PATCH /api/v1/organization` mit dem Feld `dunningLevels` (höchstens 5 Stufen, aufsteigend, Gebühr bis 100 €).

Gemahnt werden Beitragsrechnungen und Rechnungen. Mahngebühren und Gutschriften werden nicht gemahnt.

### Mahnvorschlag abarbeiten

1. Menü → „Rechnungen“ → Reiter „Mahnwesen“.
2. Die Liste zeigt jede Rechnung, die ihre nächste Stufe erreicht hat: „Rechnung“, „Empfänger:in“, „Offen“, „Tage überfällig“, „Nächste Stufe“ mit Gebühr.
3. Bei jeder Rechnung „Anwenden“. OpenVerein meldet: „Mahnstufe … angewendet. Der Versand per E-Mail oder Brief ist ein eigener Schritt.“
4. Auf die Rechnungsnummer klicken. Die Rechnung öffnet sich.
5. „Mahnung per E-Mail“ → „Jetzt senden?“ → „Ja, senden“.
6. Wer Briefe bevorzugt oder keine E-Mail hat, steht unter „Als Brief drucken“. „Brief als PDF“ oder „Alle … Briefe als ein PDF“ erzeugt das Mahnschreiben.

Es gibt keinen Knopf für alle Rechnungen auf einmal. Du wendest jede Stufe einzeln an.

Was verschickt wird:

- **E-Mail:** der Text „Mahnung“ aus Einstellungen → „E-Mail“ → „Texte“, mit der Rechnung als PDF im Anhang. Ist die Rechnung inzwischen bezahlt, geht die E-Mail nicht raus.
- **Brief:** ein Mahnschreiben mit Mahnstufe, offenem Betrag, Mahngebühr und einer Zahlungsfrist von 14 Tagen ab heute.

Bekannte Einschränkung: Ab der zweiten Mahnung per E-Mail lässt OpenVerein die Rechnung aus und meldet „… schon früher per E-Mail verschickt, diesmal ausgelassen.“ Dann erscheint auch kein Brief. Die zweite Mahnung musst Du derzeit selbst schicken oder über die API mit `"resend": true` (`POST /api/v1/invoices/send-mail`).

### Mahngebühr

Hat eine Stufe eine Gebühr, erstellt OpenVerein beim „Anwenden“ eine eigene Rechnung der Art „Mahngebühr“. Sie ist nach dem Zahlungsziel fällig und wird selbst nicht gemahnt. In der ursprünglichen Rechnung steht sie unter „Mahnungen“ mit dem Link „(eigene Rechnung)“.

### Mahnpause

Zum Beispiel bei vereinbarter Ratenzahlung.

1. Rechnung anklicken → „Mahnpause“.
2. „Keine Mahnung bis“ und „Grund“ eintragen. Der Grund ist Pflicht.
3. „Speichern“.

Die Rechnung erscheint erst nach diesem Datum wieder im Mahnvorschlag. Pause aufheben: „Mahnpause“ → Datum leeren → „Speichern“.

### Ausbuchen

Wenn eine Forderung nicht mehr einzutreiben ist.

1. Rechnung anklicken → „Ausbuchen“.
2. „Grund für die Ausbuchung von …“ eintragen, zum Beispiel „Mitglied verzogen, unbekannt“.
3. „Ausbuchen“.

Die Rechnung hat dann den Status „Ausgebucht“. Der Grund bleibt sichtbar. Rückgängig: Abschnitt „Zahlungen“ → bei der Zeile „ausgebucht“ → „Zurücknehmen“.

---

## 10. Häufige Fragen

**Der Betrag auf einer ausgestellten Rechnung ist falsch.**
Ausgestellte Rechnungen ändern sich nicht.
1. Rechnung anklicken → „Stornieren“ → „Stornorechnung erstellen“. Ist schon eine Zahlung gebucht, nimm sie zuerst mit „Zurücknehmen“ zurück.
2. Bei Beiträgen: Fehler im Mitglied oder in der Beitragsart beheben, dann einen neuen Beitragslauf erstellen. Er rechnet den freigewordenen Zeitraum neu ab.
3. Bei einzelnen Rechnungen: neue Rechnung schreiben.
4. Die zurückgenommene Zahlung auf die neue Rechnung buchen.

**Der ganze Beitragslauf war falsch.**
Im Lauf „Lauf aufheben“ → „Ja, aufheben“. Danach Fehler beheben und neu abrechnen. Rechnungen mit gebuchter Zahlung musst Du vorher zurücknehmen.

**Ein Mitglied tritt mitten im Jahr aus.**
1. Im Mitglied „Kündigung erfassen“ mit „Austritt zum“.
2. Noch nicht abgerechnet: Der nächste Beitragslauf rechnet bis zum Austritt ab. Bei „anteilig nach Monaten“ nur die angefangenen Monate, bei „voller Betrag“ den ganzen Zeitraum.
3. Schon für das ganze Jahr abgerechnet: OpenVerein erstattet nicht von selbst. Willst Du anteilig erstatten, storniere die Rechnung und erstelle einen neuen Beitragslauf. Ist die Rechnung schon bezahlt, schreib stattdessen eine Gutschrift über den Erstattungsbetrag.

**Ein Mitglied wechselt die Beitragsart (zum Beispiel von Jugend zu Erwachsene).**
Für Altersgrenzen brauchst Du keinen Wechsel: Nimm Altersstufen (Abschnitt 1).
Sonst:
1. Im Mitglied → „Beiträge“ → beim alten Hauptbeitrag „Beenden“. Das Ende ist heute.
2. „Beitrag zuordnen“ mit der neuen Beitragsart, „ab“ morgen.
Ist der alte Beitrag schon über heute hinaus abgerechnet, lehnt „Beenden“ ab. Dann entweder die Rechnung stornieren oder das Ende über die API auf das Ende des abgerechneten Zeitraums setzen.

**Der Verein erhöht den Beitrag.**
Menü → „Beiträge“ → Beitragsart → „Neuer Preis ab Datum“. Nicht den alten Preis ändern und keine neue Beitragsart anlegen.

**Ein Mitglied soll weniger zahlen.**
Im Mitglied „Beitrag zuordnen“ mit „Individueller Betrag (optional)“ und Grund. Dafür den alten Hauptbeitrag erst beenden.

**Ein Mitglied steht nicht im Beitragslauf.**
Prüf im Mitglied: Hat es eine Zuordnung unter „Beiträge“? Liegt „ab“ vor dem Stichtag? Gibt es für die Beitragsart zu diesem Datum schon einen Preis? Wenn nicht, steht in der Vorschau „Für … gibt es zum … noch keinen Preis.“

**Im Lauf steht „Nachberechnung“.**
Der Zeitraum ist schon vorbei, war aber noch nicht abgerechnet. Das passiert, wenn ein Mitglied rückwirkend eingetragen wurde. Willst Du das nicht berechnen, nimm das Häkchen weg.

**Ich will eine Rechnung noch einmal per E-Mail schicken.**
Das geht in der Oberfläche noch nicht. Lade mit „PDF“ die Datei und schick sie selbst.

**Ein Mitglied hat bar bezahlt.**
Rechnung → „Zahlung erfassen“ → „Art“: „bar“ → „Zahlung buchen“.

**Ein Mitglied hat zu viel überwiesen.**
Von Hand nimmt die Rechnung nicht mehr als den offenen Betrag an. Buch den offenen Betrag und erstatte den Rest mit einer Gutschrift. Zahlungen aus dem Kontoauszug behandelt [Kapitel 4](04-bank-und-sepa.md).

---

## Was OpenVerein hier noch nicht kann

- Wiederkehrende Einzelrechnungen (zum Beispiel monatliche Hallenmiete) automatisch erstellen.
- ZUGFeRD-Rechnungen erstellen (nur XRechnung).
- Angebote per E-Mail verschicken.
- Rechnungs- und Angebotsentwürfe in der Oberfläche bearbeiten.
- Artikel in der Oberfläche ändern.
- Mahnstufen und das Nummernmuster für Angebote in der Oberfläche ändern.
- Das Ende einer Beitragszuordnung auf ein anderes Datum als heute setzen.
- Rechnungen an Personen schreiben, die nicht als Mitglied angelegt sind.


---

# 4. Bank, Kontoauszüge, Abgleich und SEPA-Lastschriften

Dieses Kapitel erklärt, wie Du Kontoauszüge einliest, Zahlungen den Rechnungen zuordnest und SEPA-Lastschriften erzeugst. Alles steht im Menü **Bank**. Die Seite hat vier Reiter:

- „Konten“: Bankkonten anlegen und Kontoauszüge einlesen.
- „Abgleich“: Kontobewegungen Rechnungen zuordnen, buchen oder abhaken.
- „Lastschriften“: SEPA-Lastschriften und Überweisungsdateien erzeugen.
- „Regeln“: wiederkehrende Umsätze einem Konto oder einer zahlenden Person zuordnen.

Begriffe in „…“ sind genau die Beschriftungen in der App.

**Wichtig vorab:** OpenVerein ist nicht mit Deiner Bank verbunden. Du lädst Kontoauszüge selbst aus dem Online-Banking herunter und in OpenVerein hoch. Umgekehrt lädst Du die SEPA-Dateien aus OpenVerein selbst im Online-Banking hoch.

**Rechte:** Für „Konten“ und „Abgleich“ brauchst Du das Recht „Bank“ für den ganzen Verein. Wer Zahlungen Rechnungen zuordnen will, braucht zusätzlich Schreibrecht für Rechnungen. Wer Bewegungen ohne Rechnung buchen will, braucht zusätzlich Schreibrecht für die Buchhaltung. Für „Lastschriften“ brauchst Du das Recht „SEPA“ und musst IBANs sehen dürfen.

---

## Kurzantwort: Wie ordne ich einer Kontobewegung eine Rechnung zu?

Das Wort „Rechnung“ meint zwei verschiedene Dinge. Es kommt darauf an, in welche Richtung das Geld geflossen ist.

### Fall A: Geld ist eingegangen (ein Mitglied oder Kunde hat eine Rechnung des Vereins bezahlt)

1. Bank → „Abgleich“ → Reiter „Offen“.
2. Such die Bewegung (Betrag ist positiv).
3. Steht in der Spalte „Vorschlag“ ein Knopf wie „R-2026-00012 zuordnen“: klick ihn. Fertig.
4. Sonst klick „Zuordnen …“. Wähl unter „Rechnung“ die passende Rechnung aus und klick „Ganzen Betrag zuordnen“.
5. Steht die Rechnung nicht in der Liste: siehe [4.4, Sonderfälle](#sonderfälle).

Die Rechnung ist danach „Bezahlt“ (oder „Teilweise bezahlt“). Die Zahlung wird automatisch gebucht.

### Fall B: Geld ist abgegangen (der Verein hat eine Eingangsrechnung bezahlt, z. B. an einen Lieferanten)

Eine direkte Verknüpfung zwischen Kontobewegung und Eingangsrechnung (Beleg) **kann OpenVerein noch nicht**. Du erledigst es in zwei Schritten:

1. Buchhaltung → „Belege“. Beim Beleg auf „Bezahlt …“ klicken. „Bezahlt am“ = Buchungstag laut Kontoauszug, „Bezahlt von“ = das Buchhaltungskonto Deiner Bank. „Buchen“.
   (Gibt es den Beleg noch nicht: „Beleg erfassen“, Häkchen „Schon bezahlt (wird dann gleich gebucht)“ setzen und dieselben Angaben machen.)
2. Bank → „Abgleich“ → „Offen“ → bei der Abbuchung „Zuordnen …“ → unter „Ohne Rechnung abhaken“ eine Notiz eintragen, z. B. „Beleg Stadtwerke 4711“ → „Abhaken“.

**Nicht** zusätzlich „Buchen“ benutzen (siehe 4.5). Sonst steht die Ausgabe zweimal in der Buchhaltung.

Ausführlich: [4.6 Eingangsrechnungen und Zahlungsausgänge](#46-eingangsrechnungen-belege-und-zahlungsausgänge).

---

## 4.1 Einmal einrichten

Bevor Du Auszüge einliest oder Lastschriften erzeugst:

1. **Buchhaltungskonto der Bank:** Buchhaltung → „Einstellungen“ → Abschnitt „Zahlungen automatisch buchen“. Bei „Bank (Standard)“ das Geldkonto für die Bank wählen. Hast Du mehrere Bankkonten, kannst Du für jedes ein eigenes Buchungskonto wählen (Standard: „wie Bank (Standard)“). Ohne Buchungskonto lässt sich keine Kontobewegung buchen.
2. **Für Lastschriften zusätzlich:**
   - Einstellungen → „Verein“ → Abschnitt „Briefkopf und Bankverbindung“ → „Gläubiger-ID“ eintragen (von der Bundesbank vergeben, z. B. DE98ZZZ09999999999).
   - Ebenda „Vorabankündigung“: Tage zwischen Rechnung und Lastschrift. Standard sind 14 Tage. Eine kürzere Frist nur, wenn sie im Mandat vereinbart ist.
   - Ebenda „Verwendungszweck“: Text, der beim Mitglied auf dem Kontoauszug steht. Bis 140 Zeichen. Platzhalter: `{{rechnungsnummer}}`, `{{mitgliedsnummer}}`, `{{zeitraum}}`, `{{verein}}`.
   - Zwei-Faktor-Anmeldung einrichten: Einstellungen → „Sicherheit“. Ohne sie kannst Du keine SEPA-Datei erzeugen.

Die IBAN und BIC unter Einstellungen → „Verein“ stehen nur auf Rechnungen (mit GiroCode). In die SEPA-Dateien schreibt OpenVerein die IBAN und BIC des **Bankkontos** aus Bank → „Konten“.

---

## 4.2 Bankkonto anlegen

1. Bank → „Konten“ → „Bankkonto anlegen“.
2. Felder ausfüllen:
   - „Name“ (vorbelegt mit „Vereinskonto“)
   - „IBAN“ (wird mit Prüfziffer geprüft)
   - „BIC (optional)“
   - „Saldo am“: Stichtag des Anfangssaldos (vorbelegt: 1. Januar des laufenden Jahres)
   - „Anfangssaldo“: Kontostand an diesem Stichtag
3. „Anlegen“.

**Den Anfangssaldo richtig wählen:** OpenVerein rechnet: Anfangssaldo + alle eingelesenen Bewegungen = Saldo. Nimm deshalb den Kontostand **vor** der ersten Bewegung, die Du einlesen willst. Das ist meist der Anfangssaldo des ersten Kontoauszugs.

**Gut zu wissen:**

- Jede IBAN gibt es nur einmal. Die IBAN eines Kontos lässt sich nicht ändern. Für ein anderes Konto legst Du ein neues Bankkonto an.
- Name, Anfangssaldo, Vorlauffrist für Lastschriften (Standard 2 Bankarbeitstage) und Auftragslimit kannst Du in der Oberfläche nach dem Anlegen nicht mehr ändern. Das geht nur über die API (`PATCH /api/v1/bank-accounts/{id}`).

Die Tabelle zeigt je Konto: „Konto“, „IBAN“, „Saldo“, „Letzte Buchung“ und „Offen“ (Zahl der noch nicht abgeglichenen Bewegungen, mit Link zum Abgleich).

---

## 4.3 Kontoauszug einlesen

1. Im Online-Banking den Kontoauszug herunterladen, am besten als **CAMT.053** (XML).
2. Bank → „Konten“ → in der Zeile des Kontos „Auszug einlesen“.
3. Datei wählen. OpenVerein liest sie sofort ein und gleicht danach automatisch ab.
4. Die Meldung sagt, was passiert ist, z. B. „42 Buchungen eingelesen, 3 doppelte übersprungen. 30 automatisch zugeordnet, 1 Rücklastschriften verbucht.“ Mit „Zum Abgleich“ geht es weiter.

### Welche Formate?

| Format | Was geht |
|---|---|
| **CAMT.053** (XML, Versionen .001.02 bis .001.08) | Empfohlen. Mit Salden, End-to-End-Referenz, Mandatsreferenz und Rückgabegrund. Sammelbuchungen werden in Einzelposten zerlegt, wenn die Bank die Details mitliefert. Nur gebuchte Umsätze („BOOK“) werden übernommen, vorgemerkte nicht. Nur Euro. |
| **CSV** | Für Exporte, die eine Kopfzeile mit Datum und Betrag haben (z. B. Sparkasse, Volksbank, DKB, ING). Trennzeichen Semikolon oder Komma. Datum als `TT.MM.JJJJ` oder `JJJJ-MM-TT`. Betrag als `1.234,56` oder `1,234.56`, Abbuchungen mit Minuszeichen. |

Nicht unterstützt: CAMT.052 und CAMT.054, MT940, ZIP-Dateien, Excel-Dateien. Packe eine ZIP-Datei vorher aus. Die Dateiendung muss `.xml`, `.csv` oder `.txt` sein. Eine Datei darf höchstens 50 MB groß sein.

**CSV-Spalten, die OpenVerein erkennt** (Groß- und Kleinschreibung egal):

- Datum (Pflicht): „Buchungstag“, „Buchungsdatum“, „Datum“, „Buchung“, „Date“, „Booking date“
- Betrag (Pflicht): „Betrag“, „Umsatz“, „Betrag (EUR)“, „Betrag in EUR“, „Betrag (€)“, „Amount“
- Name: z. B. „Beguenstigter/Zahlungspflichtiger“, „Name Zahlungsbeteiligter“, „Auftraggeber/Empfänger“, „Zahlungsempfänger“, „Empfänger“, „Name“
- IBAN: „Kontonummer/IBAN“, „IBAN Zahlungsbeteiligter“, „IBAN“, „Kontonummer“, „IBAN Auftraggeber“
- Verwendungszweck: „Verwendungszweck“, „Vorgang/Verwendungszweck“, „Zweck“, „Purpose“, „Reference“
- Valuta, End-to-End-Referenz („Kundenreferenz (End-to-End)“, „End-to-End-Referenz“) und „Mandatsreferenz“ werden mitgenommen, wenn vorhanden.

Grenzen bei CSV:

- Zeilen ohne lesbares Datum oder ohne Betrag werden übersprungen. Die Meldung nennt ihre Zahl.
- Exporte mit einer eigenen Spalte „Soll/Haben“ und Beträgen ohne Vorzeichen liest OpenVerein falsch: Alle Beträge kommen als Eingänge an. Nimm dann CAMT.053.
- CSV enthält keine Salden. Die Saldoprüfung (unten) entfällt.
- Rücklastschriften erkennt OpenVerein in CSV nur am Wort „Rücklastschrift“, „Retoure“ oder „Rückgabe“ im Verwendungszweck. Zuordnen kann es sie automatisch nur, wenn die End-to-End-Referenz in einer eigenen Spalte steht.
- Umlaute können falsch erscheinen, wenn die Bank die Datei nicht als UTF-8 speichert.

### Doppelte Buchungen

- **Dieselbe Datei zweimal:** wird abgelehnt mit „Diese Datei wurde für dieses Konto schon importiert.“
- **Überlappende Zeiträume** (z. B. Auszug 1.–15. und 10.–31. März): Jede Bewegung bekommt einen Fingerabdruck aus Datum, Betrag, IBAN der Gegenseite, Verwendungszweck, End-to-End-Referenz und Bankreferenz. Bewegungen mit gleichem Fingerabdruck werden übersprungen. Zwei echte gleiche Zahlungen am selben Tag in einer Datei bleiben beide erhalten.
- Bei CSV nennt die Meldung bis zu fünf übersprungene Bewegungen. Ist eine davon doch eine neue Zahlung, erfasse sie von Hand.
- **Bleib bei einem Format.** CAMT und CSV liefern unterschiedliche Texte und Referenzen. Liest Du denselben Zeitraum einmal als CAMT und einmal als CSV ein, erkennt OpenVerein die Doppelten nicht.

### Saldoprüfung (nur CAMT)

Nach dem Einlesen vergleicht OpenVerein den Endsaldo des Auszugs mit Anfangssaldo + allen eingelesenen Bewegungen. Weicht er ab, kommt die Meldung „Der Saldo laut Auszug (…) weicht vom Saldo in OpenVerein (…) ab.“ Typische Gründe: falscher Anfangssaldo oder ein fehlender Auszug davor.

- Am besten: Ursache beheben (fehlenden Auszug zuerst einlesen).
- Oder bewusst trotzdem einlesen: Feld „Trotzdem einlesen, weil …“ ausfüllen (mindestens 3 Zeichen) und „Mit Begründung einlesen“. Die Begründung wird gespeichert.

Gehört eine CAMT-Datei zu einer anderen IBAN, lehnt OpenVerein sie ab: „Der Auszug gehört zu einem anderen Konto (…).“

### Einen Import zurücknehmen

Unter „Eingelesene Auszüge“ steht jeder Import mit Datum, Dateiname, Zahl der Buchungen und Zeitraum. „Zurückrollen“ löscht ihn wieder, aber nur:

- den **zuletzt** eingelesenen Auszug dieses Kontos, und
- nur, solange **keine** seiner Bewegungen zugeordnet, gebucht oder abgehakt ist.

Achtung: Der automatische Abgleich läuft direkt nach dem Einlesen. Hat er schon etwas zugeordnet, bleibt der Auszug stehen („Buchungen aus diesem Import wurden schon zugeordnet.“). Dann hebst Du die Zuordnungen erst im Abgleich auf.

---

## 4.4 Abgleich: Zahlungseingänge Rechnungen zuordnen

Bank → „Abgleich“. Oben wählst Du die Ansicht:

| Reiter | Inhalt |
|---|---|
| „Offen“ | Noch nicht erledigte Bewegungen, mit Vorschlägen |
| „Zugeordnet“ | Einer Rechnung, einer Lastschrift oder einer Rücklastschrift zugeordnet |
| „Gebucht“ | Ohne Rechnung direkt auf ein Konto gebucht (mit „Buchung Nr. …“) |
| „Abgehakt“ | Ohne Rechnung und ohne Buchung als erledigt markiert, mit Notiz |

Die Tabelle zeigt „Datum“, „Von / an“ (Name und gekürzte IBAN), „Verwendungszweck“, „Betrag“ und „Vorschlag“ bzw. „Zuordnung“. Abbuchungen stehen in Rot.

Jede Ansicht zeigt höchstens 100 Bewegungen, die neuesten zuerst. Ältere erscheinen, sobald Du die neueren erledigt hast.

### Automatisch abgleichen

Das passiert nach jedem Import von selbst. Mit „Automatisch abgleichen“ (Reiter „Offen“) startest Du es erneut, z. B. nachdem Du neue Rechnungen ausgestellt hast.

OpenVerein ordnet **ohne Rückfrage** nur in diesen Fällen zu, in dieser Reihenfolge:

1. **Gutschrift einer Lastschrift:** Die Bewegung trägt die End-to-End-Referenz (beginnt mit `OV`) einer Lastschrift aus OpenVerein, und der Betrag stimmt.
2. **Rücklastschrift:** Eine Abbuchung trägt die End-to-End-Referenz einer eingezogenen Lastschrift (siehe 4.7, Schritt 8).
3. **Sammelgutschrift:** Ein Eingang entspricht genau der Summe einer Lastschriftdatei mit mehreren Posten, auf demselben Konto. Buchungsdatum **oder** Wertstellung liegen am Einzugsdatum oder höchstens 10 Tage danach. Ist eine Position schon zurückgegeben, passt der Eingang auch, wenn er trotzdem die Summe der ganzen Datei ist: Die offenen Posten werden beglichen, die zurückgegebene Rechnung bleibt offen. Die Zahlung der zurückgegebenen Position steht dann auf der Gutschrift und wird am Tag der Rücklastschrift zurückgebucht.
4. **Rechnungsnummer und Betrag:** Im Verwendungszweck steht genau **eine** Rechnungsnummer, und der Betrag ist genau der offene Betrag dieser Rechnung. Auch Rechnungsnummern, die die Bank mit einem Zeilenumbruch zerreißt, werden gefunden.

Alles andere ordnet OpenVerein nie selbst zu. Es macht nur Vorschläge.

Bewegungen in einem abgeschlossenen Zeitraum (vor dem Sperrdatum der Buchhaltung) gleicht OpenVerein nicht automatisch ab.

### Vorschläge

Unter „Passende Rechnungen“ stehen bis zu fünf offene Rechnungen, die wahrscheinlichste zuerst. Jede Zeile nennt mit Häkchen, **warum** sie vorgeschlagen wird. Eine Prozentzahl zeigt die Oberfläche nicht.

| Begründung (so steht sie in der App) | Was dahintersteckt |
|---|---|
| „Rechnungsnummer im Verwendungszweck“ | Eine Rechnungsnummer steht im Text der Bewegung. Der stärkste Grund. |
| „Bekannte IBAN“ | Die IBAN des Zahlers gehört zu einem SEPA-Mandat der Person, an die die Rechnung ging. IBANs, die nur irgendwo anders stehen, kennt der Abgleich nicht. |
| „Name der Gegenpartei“ | Der Name auf dem Auszug stimmt **genau** mit „Vorname Nachname“, „Nachname, Vorname“ oder einem Firmennamen überein. „M. Mustermann“ statt „Max Mustermann“ findet er nicht. |
| „Regel ‚…‘“ | Eine gemerkte Regel ordnet dieses Konto dieser Person zu (siehe „Zahler:in merken“ unten und 4.5). |
| „Betrag passt genau“ | Die Bewegung deckt den offenen Betrag der Rechnung auf den Cent. |
| „‚Vorname‘ im Verwendungszweck“ | Der Vorname der Empfängerin steht im Text. |
| „Gleicher Haushalt“, „… zahlt für den Haushalt …“ | Die Rechnung gehört zu einem Haushalt, den der Zahler bezahlt oder dem er angehört (Abschnitt 3 in [Kapitel 3](03-beitraege-und-rechnungen.md)). |

Nicht vorgeschlagen werden: Rechnungen, die gerade in einem laufenden Lastschrifteinzug stecken, Gutschriften und Stornorechnungen.

Den Abgleich über **Mitgliedsnummer oder Mandatsreferenz** kann OpenVerein nicht.

### Zahler:in merken

Unter den Vorschlägen steht „Künftig Zahlungen von diesem Konto der gewählten Person und ihrem Haushalt vorschlagen“. Setzt Du den Haken und ordnest dann zu, merkt sich OpenVerein die IBAN zusammen mit der Person. Beim nächsten Eingang von diesem Konto stehen deren offene Rechnungen mit der Begründung „Regel ‚…‘“ im Vorschlag — auch ohne Rechnungsnummer im Verwendungszweck und ohne SEPA-Mandat.

Die gemerkten Einträge stehen unter Bank → „Regeln“ und lassen sich dort löschen (4.5).

### Mit einem Klick zuordnen

Deckt die Bewegung den offenen Betrag einer Rechnung genau, ist der erste Vorschlag hervorgehoben und trägt „Zuordnen“. Ein Klick genügt.

- Bleibt nach der Zahlung noch etwas offen, heißt der Knopf „Teilweise zuordnen“ und die Zeile sagt, wie viel offen bliebe.
- Ist die Zahlung höher als der offene Betrag, heißt er „Aufteilen …“ und führt in den Aufteilen-Dialog (siehe „Sonderfälle“).

Mit der Tastatur geht es schneller: `J` und `K` springen zur nächsten und vorigen Bewegung, `Enter` ordnet den passenden Vorschlag zu, `Z` macht den letzten Schritt rückgängig. Die Tastenleiste steht unter der Liste.

### Von Hand zuordnen

Passt kein Vorschlag, stehen unter „Etwas anderes“ diese Wege:

| Weg | Wofür |
|---|---|
| „Andere Rechnung suchen“ | Freie Suche nach Name, Nummer oder Betrag über alle offenen Rechnungen |
| „Auf mehrere Rechnungen oder Konten aufteilen“ | Eine Zahlung auf mehrere Rechnungen und/oder Konten verteilen |
| „Beleg zuordnen“ (nur bei Abbuchungen) | Die Ausgabe gehört zu einer Eingangsrechnung: Suche nach Lieferant, Nummer oder Betrag (4.6) |
| „Ohne Rechnung buchen“ | Spende, Zuschuss, Miete, Gebühren, Material (4.5) |
| „Einem Lastschrifteinzug zuordnen“ (nur bei Gutschriften) | Die Bank hat eine Lastschriftdatei als eine Sammelgutschrift gebucht und keine Referenzen mitgeschickt. OpenVerein zeigt die Dateien des Kontos, die noch auf Geld warten, und ob der Betrag passt. „Zuordnen“ begleicht die offenen Posten der Datei |
| „Als Rücklastschrift buchen“ | Abbuchung ist eine Rücklastschrift, deren Referenz nicht erkannt wurde (4.7, Schritt 8) |
| „Abhaken, gehört nicht in die Buchhaltung“ | Nur eine Markierung mit Notiz, es wird nichts gebucht (4.5) |

Die Rechnung gilt nach dem Zuordnen als bezahlt bzw. teilweise bezahlt. Die Zahlung wird mit dem Buchungstag des Kontoauszugs gebucht (auf das Buchungskonto dieses Bankkontos).

### Sonderfälle

| Fall | So gehst Du vor |
|---|---|
| **Teilzahlung** (weniger als offen) | Beim Vorschlag „Teilweise zuordnen“. Die Rechnung steht danach auf „Teilweise bezahlt“. Automatisch ordnet OpenVerein Teilzahlungen nie zu. |
| **Eine Zahlung für mehrere Rechnungen** | „Zuordnen …“ → „Auf mehrere Rechnungen oder Konten aufteilen“. Je Teil „Rechnung“ oder „Konto“, Betrag eintragen, „Teil hinzufügen“ für den nächsten. Rechts steht „Noch … offen“, „… zu viel“ oder „Geht auf“; speichern geht erst, wenn es aufgeht. Dann „Aufteilen und speichern“. |
| **Überzahlung** (mehr als offen) | Der Knopf heißt dann „Aufteilen …“. Im Aufteilen-Dialog kommt ein Teil auf die Rechnung, der Rest auf ein Konto (z. B. 4400 Sonstige Einnahmen) oder auf eine weitere Rechnung. Ein **Guthaben** auf dem Mitgliedskonto führen kann OpenVerein weiterhin nicht; den Rest musst Du also buchen oder erstatten. |
| **Zahlung von Dritten** (z. B. Eltern zahlen für ihr Kind) | Wer zahlt, spielt keine Rolle. Steht die Rechnungsnummer im Verwendungszweck, kommt der Vorschlag trotzdem. Fehlt sie und gibt es keinen Vorschlag: Weg wie in der nächsten Zeile. |
| **Rechnung steht nicht im Vorschlag** | „Zuordnen …“ → „Andere Rechnung suchen“ und nach Name, Nummer oder Betrag suchen. Deckt die gefundene Rechnung den Betrag nicht, führt die Auswahl in den Aufteilen-Dialog. |
| **Rechnung steckt in einem laufenden Lastschrifteinzug** | Zuordnen wird abgelehnt: „Die Rechnung steckt in einem laufenden Lastschrifteinzug.“ Die Bank zieht sie ja ein. Warte die Gutschrift oder Rücklastschrift ab oder ziehe den Einzug zurück (4.7, Schritt 9). |
| **Sammelgutschrift der Bank wird nicht zugeordnet** (die Bank schickt nur ihre eigene Sammlerreferenz, oder bucht vor dem Einzugstag) | „Zuordnen …“ → „Einem Lastschrifteinzug zuordnen“ und die Datei wählen. Das geht nur, wenn der Betrag genau zur Datei passt: Summe aller Posten der Datei, auch wenn einzelne schon zurückgegeben sind. Eine Gutschrift nur über die übrigen Posten ordnet OpenVerein nicht zu. Sonst zuerst die Abweichung klären, z. B. eine Bankgebühr oder eine fehlende Rücklastschrift. |
| **Bewegung liegt im gesperrten Zeitraum** | Zahlungen lassen sich dort nicht buchen. Sperrdatum unter Buchhaltung → „Einstellungen“ prüfen. |

Hinweis zu „Zahlung erfassen“: Eine dort erfasste Überweisung bucht OpenVerein auf das Konto „Bank (Standard)“ aus Buchhaltung → „Einstellungen“, nicht auf das Buchungskonto eines bestimmten Bankkontos. Bei mehreren Bankkonten prüfe das im Journal.

### Zuordnung aufheben

- Reiter „Zugeordnet“ → „Aufheben“. Die Zahlung wird zurückgenommen, die Rechnung ist wieder offen, die Bewegung wieder „Offen“. Gehörte die Zahlung zu einer Lastschrift, steht der Posten wieder auf „Im Einzug“.
- Eine verbuchte Rücklastschrift lässt sich nicht aufheben.
- Im abgeschlossenen Zeitraum geht Aufheben nicht. Korrigiere dann bei der Rechnung oder öffne den Zeitraum wieder.

---

## 4.5 Bewegungen ohne Rechnung: buchen oder abhaken

Nicht jede Bewegung gehört zu einer Rechnung: Kontoführungsgebühren, Zuschüsse, Zinsen, Porto. Dafür gibt es zwei Wege. Sie wirken sehr unterschiedlich.

| | „Buchen“ | „Abhaken“ |
|---|---|---|
| Was passiert | Je Bewegung eine Buchung im Journal (Einnahme oder Ausgabe) | Nur eine Markierung mit Notiz. **Nichts wird gebucht.** |
| Wofür | Geld, das sonst nirgends gebucht ist (Gebühren, Zuschüsse, Spenden ohne Rechnung) | Geld, das schon anders gebucht ist (z. B. Beleg „Bezahlt …“, Zahlung in der Rechnung von Hand erfasst, Umbuchung zwischen eigenen Konten, die Du in der Buchhaltung gebucht hast) |
| Steht danach unter | „Gebucht“ | „Abgehakt“ |
| Rückgängig | „Stornieren“ | In der Oberfläche **noch nicht** möglich (nur über die API) |

### Mehrere Bewegungen auf einmal buchen

1. Bank → „Abgleich“ → „Offen“.
2. Die Bewegungen per Häkchen auswählen. Nur Eingänge **oder** nur Ausgänge. Bei gemischter Auswahl steht da: „Einnahmen und Ausgaben bitte getrennt auswählen.“
3. In der Leiste oben („… ausgewählt, … €“) unter „Konto wählen …“ das Einnahmen- bzw. Ausgabenkonto wählen.
4. Sphäre wählen, oder „Sphäre des Kontos“ lassen.
5. „Buchen“.

Jede Bewegung wird eine eigene Buchung am Buchungstag. Buchungstext ist „Name: Verwendungszweck“ aus dem Auszug. Die Bewegungen stehen dann unter „Gebucht“ mit „Buchung Nr. …“.

Gut zu wissen:

- Die Häkchen siehst Du nur mit Schreibrecht für Bank **und** Buchhaltung.
- Steuersatz und Kostenstelle kannst Du hier in der Oberfläche nicht wählen (über die API schon). Brauchst Du sie, buche unter Buchhaltung → „Buchen“ und hake die Bewegung danach ab.
- Bewegungen mit Datum in der Zukunft werden abgelehnt.
- Fehlt dem Bankkonto ein Buchungskonto: „Das Bankkonto … hat kein Buchhaltungskonto.“ → siehe 4.1.
- Einen Beleg (Datei) kannst Du an diese Buchung nicht anhängen. Für Ausgaben mit Lieferantenrechnung nimm deshalb den Weg über „Belege“ (4.6).

### Regeln für wiederkehrende Umsätze

Kontoführung, Hallenmiete, Stadtwerke: Dieselbe Gegenpartei kommt jeden Monat. Dafür gibt es **Bank → „Regeln“**. Eine Regel sagt: *Wenn* eine Bewegung bestimmte Angaben enthält, *dann* gehört sie auf dieses Konto — oder zu dieser zahlenden Person.

**Regel anlegen** („Regel anlegen“):

1. „Name“, z. B. „Kontoführung“.
2. Abschnitt „Wenn (alle Angaben müssen passen)“: „Gegenpartei enthält“ (z. B. „Sparkasse“), „Verwendungszweck enthält“ (z. B. „Hallenmiete“), „IBAN der Gegenpartei (optional)“. Du musst nicht alles ausfüllen; was Du ausfüllst, muss zutreffen. Groß- und Kleinschreibung spielt keine Rolle.
3. Abschnitt „Dann buchen auf“: „Konto“ wählen (Einnahmen- oder Ausgabenkonten), „Sphäre“ wählen oder „Sphäre des Kontos“ lassen.
4. „Vorschau“ zeigt, welche **offenen** Umsätze die Regel trifft. Jeder bekommt ein Häkchen; der Knopf heißt dann „Speichern und … Umsätze über … € buchen“ und erledigt beides auf einmal.
5. Sonst einfach „Speichern“.

**„Automatisch buchen, wenn ein neuer Auszug eingelesen wird“**: Mit diesem Haken bucht OpenVerein passende Bewegungen beim Import selbst, ohne Rückfrage. Ohne ihn bleibt die Bewegung offen und zeigt im Abgleich den Knopf **„Buchen wie Regel“**. Der Haken erscheint nur mit Schreibrecht für Bank **und** Buchhaltung. Jede so entstandene Buchung lässt sich stornieren wie jede andere.

**Regeln merken statt tippen:** Beim „Ohne Rechnung buchen“ im Abgleich steht „Als Regel merken: Umsätze von ‚…‘ so vorschlagen“. Ein Haken dort legt die Regel mit Gegenpartei, Konto und Sphäre an.

Gut zu wissen:

- Trifft mehr als eine Konto-Regel, gilt die **älteste**.
- Eine Konto-Regel greift nur in ihre Richtung: Ein Einnahmenkonto trifft nur Eingänge, ein Ausgabenkonto nur Abbuchungen.
- Regeln auf eine **Person** (aus „Zahler:in merken“, 4.4) greifen nur bei Eingängen und buchen nie selbst. Sie machen nur Vorschläge. In der Liste stehen sie mit „Zahler:in: …“ und lassen sich nur löschen, nicht ändern.
- Regeln wirken auf **offene** Bewegungen. Schon gebuchte oder abgehakte fasst eine neue Regel nicht mehr an.

### Buchung zurücknehmen

Reiter „Gebucht“ → „Stornieren“. OpenVerein bucht eine Gegenbuchung mit heutigem Datum. Die Originalbuchung bleibt sichtbar (GoBD). Die Bewegung ist wieder „Offen“. Im abgeschlossenen Zeitraum geht das nicht.

### Einzeln abhaken

1. Bei der Bewegung „Zuordnen …“.
2. Unter „Ohne Rechnung abhaken“ eine Notiz eintragen (mindestens 2 Zeichen), z. B. „Beleg Stadtwerke 4711 bezahlt“.
3. „Abhaken“.

**Achtung:** Abgehakte Bewegungen fehlen in der EÜR, wenn sie nicht anders gebucht sind. Hake eine Kontoführungsgebühr deshalb nicht ab, sondern buche sie.

Die EÜR warnt, solange im Zeitraum Bewegungen „Offen“ sind („… Kontobewegungen im Zeitraum noch nicht zugeordnet: Die EÜR ist unvollständig.“). Abgehakte Bewegungen zählt sie nicht mit.

---

## 4.6 Eingangsrechnungen (Belege) und Zahlungsausgänge

Eingangsrechnungen heißen in OpenVerein **Belege** (Buchhaltung → „Belege“). Rechnungen an Mitglieder heißen **Rechnungen** (Menü „Rechnungen“).

**Was es gibt:**

- Zahlungseingänge lassen sich **Rechnungen** zuordnen (4.4).
- Zahlungsausgänge lassen sich nur Lastschrift-Rücklastschriften und eigenen Erstattungsüberweisungen (Gutschriften, 4.8) zuordnen.

**Was es noch nicht gibt:**

- Einen Beleg mit einer Abbuchung verknüpfen. Das kann OpenVerein noch nicht. Der Knopf „Ganzen Betrag zuordnen“ erscheint bei Abbuchungen gar nicht.
- Vorschläge für Belege im Abgleich.
- Belege per Überweisungsdatei (pain.001) bezahlen. Die Überweisungsdatei gibt es nur für Gutschriften an Mitglieder.

**So machst Du es heute (empfohlen):**

1. Beleg erfassen: Buchhaltung → „Belege“ → „Beleg erfassen“. Datei wählen, „Von (Lieferant)“, „Rechnungsnummer“, „Belegdatum“, „Fällig am (optional)“, Positionen mit „Ausgabenkonto“. „Speichern“. Der Beleg ist „offen“.
2. Rechnung im Online-Banking bezahlen.
3. Kontoauszug einlesen (4.3). Die Abbuchung steht im Abgleich unter „Offen“.
4. Buchhaltung → „Belege“ → beim Beleg „Bezahlt …“. „Bezahlt am“ = Buchungstag laut Auszug, „Bezahlt von“ = Buchungskonto der Bank. „Buchen“. Jetzt ist die Ausgabe gebucht, mit Beleg.
5. Bank → „Abgleich“ → „Offen“ → bei der Abbuchung „Zuordnen …“ → „Ohne Rechnung abhaken“ → Notiz mit Lieferant und Belegnummer → „Abhaken“.

Damit ist die Ausgabe genau einmal gebucht und die Bewegung erledigt.

**Nicht so:** Die Abbuchung mit „Buchen“ auf ein Ausgabenkonto buchen **und** den Beleg als bezahlt buchen. Dann steht die Ausgabe zweimal in der EÜR.

**Auslagen von Mitgliedern:** Nimmst Du eine eingereichte Auslage an („Annehmen …“), wird daraus ein offener Beleg. Erstatte den Betrag per Überweisung und geh dann vor wie oben ab Schritt 3.

---

## 4.7 SEPA-Lastschrift Schritt für Schritt

### Voraussetzungen

- Gläubiger-ID, Vorabankündigung und Verwendungszweck sind eingetragen (4.1).
- Das Bankkonto, auf das das Geld kommen soll, ist unter Bank → „Konten“ angelegt, mit richtiger IBAN und BIC.
- Deine Bank hat Dich für SEPA-Lastschriften freigeschaltet (Inkassovereinbarung). Das klärst Du mit der Bank, nicht in OpenVerein.
- Du hast die Zwei-Faktor-Anmeldung eingerichtet. Beim Erzeugen und beim Zurückziehen eines Einzugs fragt OpenVerein nach einem Code aus der Authenticator-App („Kurz bestätigen“ → „Code“ → „Bestätigen“), wenn Deine letzte Bestätigung älter als zehn Minuten ist.
- Du darfst IBANs sehen. Sonst verweigert OpenVerein die Datei („Die SEPA-Datei enthält IBANs, die Du nicht sehen darfst.“).

### Die Reihenfolge ist wichtig

Die **Rechnung ist die Vorabankündigung**. Beim Ausstellen schreibt OpenVerein auf die Rechnung: Betrag, frühestes Einzugsdatum (= Fälligkeit), Mandatsreferenz und Gläubiger-ID. Das geht nur, wenn beim Ausstellen schon beides stimmt:

1. Zahlungsart des Mitglieds ist „Lastschrift“, und
2. das Mandat ist „Aktiv“.

Fehlt das beim Ausstellen, steht auf der Rechnung nur „… ziehen wir per SEPA-Lastschrift ein, sobald Dein Mandat vorliegt.“ Diese Rechnung kann OpenVerein später nicht einziehen. Im Einzug steht sie auf „Keine Vorabankündigung mit diesem Mandat“. Dasselbe gilt, wenn nach dem Ausstellen ein neues Mandat (z. B. neue IBAN) angelegt wurde. Eine neue Vorabankündigung zu einer schon ausgestellten Rechnung **kann OpenVerein noch nicht** verschicken. Weg: Rechnung „Stornieren“ und neu ausstellen, oder das Mitglied überweist.

**Darum: erst Mandate und Zahlungsart pflegen, dann den Beitragslauf buchen.**

### Schritt 1: Mandat erfassen

1. Mitglieder → Mitglied öffnen → Abschnitt „SEPA-Lastschriftmandat“ → „Mandat erfassen“.
2. Felder:
   - „Kontoinhaber:in“ (vorbelegt mit dem Namen des Mitglieds; bei Kindern meist ein Elternteil eintragen)
   - „Unterschrieben am“ (nicht in der Zukunft)
   - „IBAN“ (wird mit Prüfziffer geprüft)
   - „BIC (optional)“
   - Häkchen „Unterschriebenes Mandat liegt noch nicht vor“, wenn Du das Papier noch nicht hast
3. „Speichern“.

Die **Mandatsreferenz** vergibt OpenVerein selbst: Mitgliedsnummer, Bindestrich, laufende Nummer (z. B. `1042-1`). Eine eigene Referenz eintippen geht in der Oberfläche nicht, nur über die API (Feld `reference`, höchstens 35 Zeichen: Buchstaben, Ziffern und `/ - ? : ( ) . , ' +`).

**Erst- und Folgelastschrift:** Die Oberfläche legt immer ein Mandat für wiederkehrende Lastschriften an. OpenVerein schickt jede Lastschrift als Folgelastschrift (RCUR), auch die erste; das ist seit 2016 zulässig. Ein Einmal-Mandat (OOFF) geht nur über die API (`type: "one_off"`). Es wird nach dem ersten Einzug „Abgelaufen“.

Ein Formular zum Ausdrucken des Mandats gibt es im Mitglied **noch nicht**.

**Status eines Mandats:**

| Status | Bedeutung | Wird eingezogen? |
|---|---|---|
| „Unterschrift fehlt“ | Erfasst, Papier liegt nicht vor | Nein |
| „Aktiv“ | Gültig | Ja |
| „Widerrufen“ | Von Hand widerrufen, durch neues Mandat ersetzt oder nach bestimmten Rücklastschriften | Nein |
| „Abgelaufen“ | 36 Monate ohne Lastschrift (nächtliche Prüfung; zählt wird die letzte Lastschrift, nicht das Unterschriftsdatum; ein übernommenes Mandat ohne Datum zählt ab dem Import; das Datum trägst Du am Mandat unter „Letzte Lastschrift eintragen“ nach) oder Einmal-Mandat verbraucht | Nein |

**Knöpfe im Abschnitt:**

- „Unterschrift liegt vor“: macht aus „Unterschrift fehlt“ ein aktives Mandat.
- „Neues Mandat (z. B. neue IBAN)“: legt ein neues Mandat an. Das bisherige wird dabei widerrufen. Geht nicht, solange ein Einzug mit dem alten Mandat läuft.
- „Widerrufen“: mit „Grund“, dann „Widerrufen“. Geht nicht, solange ein Einzug mit dem Mandat läuft.

Pro Person gibt es immer nur ein aktives Mandat.

### Schritt 2: Zahlungsart einstellen

Mitglieder → Mitglied öffnen → Abschnitt „Beiträge“ → „Zahlungsart“ → „Lastschrift“. (Weitere Werte: „Überweisung“, „Bar“, „Nicht festgelegt“.)

### Schritt 3: Rechnungen ausstellen

Wie gewohnt, z. B. über den Beitragslauf ([Kapitel 3](03-beitraege-und-rechnungen.md)). Die Fälligkeit („Fällig am“) ist das früheste Einzugsdatum.

### Schritt 4: Einzug vorbereiten

1. Bank → „Lastschriften“ → oben „Lastschriften einziehen“.
2. Die Tabelle zeigt alle offenen Rechnungen von Mitgliedern: „Rechnung“, „Empfänger:in“ (mit Mandatsreferenz), „Fällig“, „Betrag“ und „Bereit?“.
3. Spalte „Bereit?“:

| Anzeige | Bedeutung | Was tun |
|---|---|---|
| „Bereit“ | Kann eingezogen werden | nichts |
| „Zahlt nicht per Lastschrift“ | Zahlungsart ist nicht „Lastschrift“ | Zahlungsart prüfen (Schritt 2) |
| „Kein aktives Mandat“ | Kein Mandat, Mandat „Unterschrift fehlt“, widerrufen, abgelaufen oder Einmal-Mandat verbraucht | Mandat erfassen oder aktivieren (Schritt 1) |
| „Keine Vorabankündigung mit diesem Mandat“ | Die Rechnung wurde ohne dieses Mandat ausgestellt | siehe „Die Reihenfolge ist wichtig“ |
| „Bereits in einem Einzug“ | Steckt in einem laufenden Einzug | abwarten oder Einzug zurückziehen |

4. Alle bereiten Rechnungen sind angehakt. Nimm das Häkchen bei denen weg, die Du diesmal nicht einziehen willst.

### Schritt 5: Datei erzeugen

1. Unter der Tabelle bei „Gutschrift auf“ das Bankkonto wählen.
2. „Einzugsdatum“ wählen. Regeln:
   - Ein Bankarbeitstag (TARGET2: kein Wochenende, nicht 1. Januar, Karfreitag, Ostermontag, 1. Mai, 25./26. Dezember).
   - Frühestens 2 Bankarbeitstage nach heute (Vorlauffrist des Bankkontos, Standard 2).
   - Nicht vor der Fälligkeit einer gewählten Rechnung.
   - Mindestens so viele Tage nach dem Rechnungsdatum wie unter „Vorabankündigung“ eingestellt (Standard 14).
   Ist das Datum zu früh, sagt OpenVerein, welche Regel verletzt ist. Liegt die späteste Fälligkeit in der Zukunft, ist sie schon vorgeschlagen.
3. Klick „Lastschriftdatei für … Posten über … € erzeugen“.
4. Bestätige mit dem Code aus der Authenticator-App, falls gefragt.

OpenVerein prüft die Datei gegen das offizielle Schema (pain.008.001.08), speichert sie und öffnet die Seite des Einzugs.

Was in der Datei steht:

- Jede Rechnung ist eine eigene Lastschrift mit eigener End-to-End-Referenz (`OV…`).
- Verwendungszweck nach Deiner Vorlage aus den Einstellungen.
- Hast Du eine IBAN-Änderung des Mitglieds übernommen (z. B. aus dem Mitgliederportal), bleibt das Mandat bestehen, und die nächste Lastschrift trägt die Änderungsangaben, die die Bank verlangt. Ein „Neues Mandat“ dagegen bekommt eine neue Mandatsreferenz.
- Bei mehr als 999 Posten oder über dem Auftragslimit des Kontos teilt OpenVerein auf mehrere Dateien auf. Einmal- und Folgelastschriften kommen in getrennte Dateien.

**Doppelabbuchung ausgeschlossen:** Eine Rechnung kann immer nur in einem laufenden Einzug stecken. Solange sie drin ist, kannst Du sie auch nicht anders bezahlen, stornieren oder ausbuchen.

### Schritt 6: Datei herunterladen und bei der Bank hochladen

1. Auf der Seite des Einzugs unter „Dateien für das Online-Banking“ bei jeder Datei auf „XML“ klicken. Der Einzug wechselt auf „Heruntergeladen“. Jeder weitere Download liefert genau dieselbe Datei (gleiche SHA-256-Prüfsumme).
2. Im Online-Banking die Datei als SEPA-Lastschrift-Sammelauftrag hochladen und dort mit TAN freigeben.
3. Zurück in OpenVerein: „Bei der Bank eingereicht“. Der Einzug steht dann auf „Bei der Bank eingereicht“.

Die Datei kann nur eine Person im Browser herunterladen, kein Agent und kein API-Schlüssel.

**Achtung, Verwechslungsgefahr:** Der Knopf „Freigeben …“ in OpenVerein ist **nicht** die Freigabe der Lastschrift. Er zieht den Einzug zurück (Schritt 9). Die Freigabe mit TAN machst Du nur im Online-Banking.

### Schritt 7: Gutschrift abgleichen

Nach dem Einzugsdatum liest Du den Kontoauszug ein (4.3). Die Gutschrift wird automatisch zugeordnet, entweder je Posten über die End-to-End-Referenz oder als Sammelgutschrift über die Summe der Datei (4.4, Regeln 1 und 3). Die Posten stehen dann auf „Gutgeschrieben“, die Rechnungen auf „Bezahlt“. Sind alle Posten gutgeschrieben oder zurückgegeben, steht der Einzug auf „Abgeschlossen“.

Klappt die automatische Zuordnung nicht (z. B. Bank bucht die Summe anders), bleibt die Gutschrift im Abgleich unter „Offen“. Eine Sammelgutschrift von Hand auf mehrere Rechnungen verteilen kann die Oberfläche noch nicht; siehe 4.4, „Eine Zahlung für mehrere Rechnungen“.

### Schritt 8: Rücklastschriften

Eine Rücklastschrift ist eine Abbuchung auf Deinem Konto. In der CAMT-Datei trägt sie die End-to-End-Referenz und einen Rückgabegrund. OpenVerein verbucht sie beim Einlesen automatisch:

- Der Posten steht auf „Zurückgegeben“.
- Die Zahlung auf die Rechnung wird zurückgenommen. Die Rechnung ist wieder offen und kann in einen neuen Einzug.
- Im Abgleich steht bei der Bewegung „Rücklastschrift: …“ mit dem Grund im Klartext, z. B. „Konto erloschen“, und unter „Zugeordnet“ „Rücklastschrift verbucht“.
- Bei „Kein gültiges Mandat“ (MD01) oder „Widerspruch durch Zahler“ (MD06) setzt OpenVerein das Mandat auf „Unterschrift fehlt“. Bei „IBAN fehlerhaft“ (AC01), „Konto erloschen“ (AC04), „Konto gesperrt“ (AC06) oder „Kontoinhaber verstorben“ (MD07) wird das Mandat „Widerrufen“. Bei „Konto nicht gedeckt“ (AM04) bleibt es aktiv.

**Von Hand** (wenn die Bank keine Referenz mitliefert, z. B. bei CSV):

1. Bank → „Lastschriften“ → Einzug öffnen → in der Spalte „Referenz“ die End-to-End-Referenz (`OV…`) des Postens ablesen.
2. Bank → „Abgleich“ → „Offen“ → bei der Abbuchung „Zuordnen …“.
3. Unter „Rücklastschrift zu Einzugsposition“ die Referenz eintragen → „Als Rücklastschrift buchen“.

**Rücklastschriftgebühr:** Ist die Abbuchung höher als der eingezogene Betrag, merkt sich OpenVerein die Differenz als Gebühr. **Gebucht wird sie noch nicht.** Buche sie selbst: Buchhaltung → „Buchen“ → „Ausgabe“. Die Gebühr dem Mitglied weiterberechnen geht über eine eigene Rechnung (Rechnungen → „Rechnung schreiben“).

Eine verbuchte Rücklastschrift lässt sich nicht aufheben. Ziehe die Rechnung erneut ein oder buche sie aus.

### Schritt 9: Einzug zurückziehen („Freigeben …“)

Nur wenn die Datei **nie** bei der Bank angekommen ist, z. B. bei falschem Einzugsdatum.

1. Einzug öffnen → „Freigeben …“.
2. „Grund“ eintragen.
3. Wurde die Datei schon heruntergeladen: Häkchen „Ich bestätige: Die Datei wurde nie bei der Bank eingereicht und ist gelöscht.“
4. „Freigeben“ und Code bestätigen.

Der Einzug steht dann auf „Freigegeben (nicht eingereicht)“, die Posten auf „Zurückgezogen“. Die Rechnungen sind wieder einziehbar. Die Datei lässt sich nicht mehr herunterladen. Ist für den Einzug schon eine Gutschrift gebucht, geht das Zurückziehen nicht mehr.

Wurde die Datei doch eingereicht, zieht die Bank das Geld ein, und mit einem neuen Einzug käme es zu einer **doppelten Abbuchung**.

### Status eines Einzugs

| Status | Bedeutung |
|---|---|
| „Datei erzeugt“ | Erzeugt, noch nicht heruntergeladen |
| „Heruntergeladen“ | Mindestens eine Datei heruntergeladen |
| „Bei der Bank eingereicht“ | Von Dir so markiert |
| „Abgeschlossen“ | Alle Posten gutgeschrieben oder zurückgegeben |
| „Freigegeben (nicht eingereicht)“ | Zurückgezogen, Rechnungen wieder frei |

Alle erzeugten Einzüge stehen unter Bank → „Lastschriften“ → „Erzeugte Dateien“ (die letzten 50).

---

## 4.8 Gutschriften überweisen (pain.001)

Für Erstattungen an Mitglieder aus **Gutschriften** (Rechnungen → „Rechnung schreiben“ → „Art“ = „Gutschrift“) erzeugt OpenVerein eine Überweisungsdatei (pain.001.001.09).

1. Bank → „Lastschriften“ → oben „Gutschriften überweisen“.
2. Offene Gutschriften von Mitgliedern erscheinen. Spalte „Bereit?“ zeigt „Bereit“ oder „Keine Bankverbindung“.
3. „Überweisen von“: Bankkonto wählen. „Ausführungsdatum“: heute oder später.
4. „Überweisungsdatei für … Posten über … € erzeugen“, Code bestätigen.
5. Datei mit „XML“ herunterladen, im Online-Banking hochladen und dort freigeben. Dann „Bei der Bank eingereicht“.
6. Nach dem nächsten Kontoauszug ordnet OpenVerein die Abbuchungen über die End-to-End-Referenz automatisch den Gutschriften zu.

Wichtig: OpenVerein überweist an die IBAN aus dem **aktiven Mandat** des Mitglieds. Ohne aktives Mandat steht die Gutschrift auf „Keine Bankverbindung“. Eine andere IBAN für Erstattungen eintragen **kann OpenVerein noch nicht**. Belege (Lieferantenrechnungen) und Gutschriften an Nicht-Mitglieder kommen nicht in die Überweisungsdatei. Die überweist Du im Online-Banking von Hand.

---

## 4.9 Was OpenVerein hier noch nicht kann

Kurz zusammengefasst, damit Du nicht suchst:

- Direkte Verbindung zur Bank (FinTS/HBCI, PSD2). Auszüge und SEPA-Dateien gehen nur per Datei.
- CAMT.052, CAMT.054, MT940, ZIP; CSV mit Soll/Haben-Spalte; eigene CSV-Profile mit Spaltenzuordnung.
- Überzahlungen als Guthaben des Mitglieds führen (aufteilen und auf ein Konto buchen geht).
- Abgleich über Mitgliedsnummer oder Mandatsreferenz. Über den Namen geht es, aber nur bei genauer Übereinstimmung.
- Bankkonto nach dem Anlegen bearbeiten (Name, Anfangssaldo, Vorlauffrist, Auftragslimit) in der Oberfläche.
- Eigene Mandatsreferenz oder Einmal-Mandat in der Oberfläche; Mandatsformular zum Ausdrucken.
- Neue Vorabankündigung für eine schon ausgestellte Rechnung.
- Rücklastschriftgebühr automatisch buchen oder weiterberechnen.
- Belege per Überweisungsdatei bezahlen; Erstattung an eine andere IBAN als die des Mandats.

---

## 4.10 Technische Referenz (für API und KI-Assistenten)

Alle Aktionen dieses Kapitels laufen über die öffentliche API unter `/api/v1`. Die vollständige Beschreibung steht in der OpenAPI-Dokumentation Deiner Installation. Beträge sind immer ganze Cent, Daten `JJJJ-MM-TT`.

| Aktion | Endpunkt |
|---|---|
| Bankkonten auflisten / anlegen / ändern | `GET`/`POST /bank-accounts`, `PATCH /bank-accounts/{id}` |
| Auszug einlesen | `POST /bank-accounts/{id}/imports` (`format`: `camt053` oder `csv`, `content`, optional `balanceOverrideReason`) |
| Import zurückrollen | `DELETE /bank-imports/{id}` |
| Bewegungen auflisten | `GET /bank-transactions?status=unmatched\|matched\|booked\|ignored\|all` (mit `suggestions`) |
| Automatisch abgleichen | `POST /bank-transactions/match` |
| Eingang Rechnungen zuordnen | `POST /bank-transactions/{id}/allocate` mit `{"allocations":[{"invoiceId":"…","amountCents":3000},{"invoiceId":"…","amountCents":6000}]}`. Die Summe muss genau dem Betrag der Bewegung entsprechen; so geht auch eine Zahlung für mehrere Rechnungen. |
| Auf mehrere Rechnungen und/oder Konten aufteilen | `POST /bank-transactions/{id}/split` (`allocations`, `postings`; Summe auf den Cent) |
| Ohne Rechnung buchen | `POST /bank-transactions/book` (`transactionIds`, `accountId`, optional `sphere`, `costCenterId`, `taxRateId`) |
| Buchungsregeln | `GET`/`POST /bank-rules`, `PUT`/`DELETE /bank-rules/{id}`, `POST /bank-rules/preview` |
| Abhaken | `POST /bank-transactions/{id}/ignore` (`note`) |
| Zuordnung, Buchung oder Abhaken zurücknehmen | `POST /bank-transactions/{id}/unmatch` |
| Rücklastschrift von Hand | `POST /bank-transactions/{id}/return` (`endToEndId`) |
| Mandate | `GET`/`POST /members/{id}/mandates`, `POST /mandates/{id}/activate`, `POST /mandates/{id}/revoke` |
| Einzug: Kandidaten / anlegen | `GET /collection-runs/candidates?kind=debit\|transfer`, `POST /collection-runs` |
| Einzug: eingereicht / zurückziehen | `POST /collection-runs/{id}/submitted`, `POST /collection-runs/{id}/release` (`reason`, `confirmNotSubmitted`) |
| Beleg als bezahlt buchen | `POST /receipts/{id}/pay` (`date`, `moneyAccountId`) |

Status von Kontobewegungen in der API: `unmatched` = „Offen“, `matched` = „Zugeordnet“, `booked` = „Gebucht“, `ignored` = „Abgehakt“.

Das Erzeugen eines Einzugs und das Zurückziehen brauchen eine frische Bestätigung mit zweitem Faktor. Die SEPA-Datei selbst (`GET /collection-runs/{id}/files/{position}`) lädt nur eine Person im Browser herunter.


---

# 5. Buchhaltung, Belege, Kasse, Spenden und Jahresabschluss

Dieses Kapitel ist für Kassenwart:innen. Es erklärt, wie Du in OpenVerein Einnahmen und Ausgaben buchst, Belege ablegst, die Barkasse führst, Spenden bestätigst und das Jahr an die Steuerberatung übergibst.

Kontoauszüge, den Abgleich mit Rechnungen und Lastschriften beschreibt [Kapitel 4: Bank und SEPA](04-bank-und-sepa.md).

Begriffe in „Anführungszeichen“ sind genau so in der App beschriftet. Ein Pfeil (→) bedeutet: im Menü links, dann im Reiter oben auf der Seite.

OpenVerein rechnet, bucht und warnt. Es berät nicht steuerlich. Ob ein Vorgang zum Beispiel in den Zweckbetrieb gehört, klärst Du mit Eurer Steuerberatung.

## 5.1 Bevor Du anfängst

- **Rolle:** Du brauchst eine Rolle mit Schreibrecht für „Buchhaltung“ und „Spenden“, zum Beispiel „Kassenwart“. Wer nur lesen darf, sieht die Seiten, aber keine Knöpfe zum Buchen.
- **Zweiter Faktor:** Wer in Finanzbereichen schreiben darf, muss die Anmeldung mit zweitem Faktor einrichten (Einstellungen → „Sicherheit“). Vorher bleiben Buchhaltung, Spenden und Bank gesperrt.
- **Menü:** Alles in diesem Kapitel liegt unter „Buchhaltung“ und „Spenden“. Die Buchhaltung hat diese Reiter: „Journal“, „EÜR“, „Haushaltsplan“, „Belege“, „Kassenbuch“, „Pauschalen“, „Konten“, „Export“, „Import“, „Einstellungen“.
- **Umstieg:** Kommst Du aus DATEV oder einem anderen Programm, fängst Du mit 5.15 an: erst den Kontenplan, dann Saldenvortrag und Buchungen des laufenden Jahres.

## 5.2 Grundprinzip in drei Sätzen

1. OpenVerein führt eine **Einnahmen-Überschuss-Rechnung nach Zufluss**: Gebucht wird, wenn Geld fließt, nicht wenn eine Rechnung entsteht.
2. **Zahlungen auf Rechnungen buchen sich selbst** (Beiträge, Rechnungen, Lastschriften). Alles andere buchst Du selbst.
3. **Gebuchtes wird nie geändert oder gelöscht.** Fehler korrigierst Du mit einem Storno (Gegenbuchung). So verlangen es die GoBD.

## 5.3 Konten, DATEV-Nummern, Sphären und Steuersätze

### Der Kontenplan

Buchhaltung → „Konten“.

OpenVerein legt für jeden Verein einen schlanken, neutralen Kontenplan an:

| Nr. | Name | Art | Sphäre (Vorgabe) |
|---|---|---|---|
| 1000 | Kasse | Geldkonto | Ideeller Bereich |
| 1100 | Bank | Geldkonto | Ideeller Bereich |
| 1360 | Geldtransit | Geldtransit | Ideeller Bereich |
| 1570 | Vorsteuer | Steuer | Wirtschaftlicher Geschäftsbetrieb |
| 1770 | Umsatzsteuer | Steuer | Wirtschaftlicher Geschäftsbetrieb |
| 4000 | Mitgliedsbeiträge | Einnahmen | Ideeller Bereich |
| 4010 | Aufnahmegebühren | Einnahmen | Ideeller Bereich |
| 4100 | Spenden | Einnahmen | Ideeller Bereich |
| 4200 | Zuschüsse | Einnahmen | Ideeller Bereich |
| 4300 | Kurs- und Teilnahmegebühren | Einnahmen | Zweckbetrieb |
| 4400 | Sonstige Einnahmen | Einnahmen | Ideeller Bereich |
| 4410 | Mahngebühren | Einnahmen | Ideeller Bereich |
| 4500 | Zinsen | Einnahmen | Vermögensverwaltung |
| 4600 | Verkauf und Bewirtung | Einnahmen | Wirtschaftlicher Geschäftsbetrieb |
| 6000 | Übungsleitung | Ausgaben | Ideeller Bereich |
| 6100 | Sportbetrieb und Material | Ausgaben | Ideeller Bereich |
| 6200 | Hallen- und Platzmiete | Ausgaben | Ideeller Bereich |
| 6300 | Verbandsabgaben | Ausgaben | Ideeller Bereich |
| 6400 | Versicherungen | Ausgaben | Ideeller Bereich |
| 6500 | Verwaltung und Porto | Ausgaben | Ideeller Bereich |
| 6600 | Kontoführung | Ausgaben | Ideeller Bereich |
| 6700 | Veranstaltungen | Ausgaben | Zweckbetrieb |
| 6800 | Wareneinkauf | Ausgaben | Wirtschaftlicher Geschäftsbetrieb |
| 6900 | Sonstige Ausgaben | Ausgaben | Ideeller Bereich |

Die Nummern sind **keine** SKR-Nummern. Einen fertigen Kontenrahmen SKR 42 oder SKR 49 bringt OpenVerein nicht mit. Das kann OpenVerein noch nicht.

### DATEV-Nummern eintragen

Ohne DATEV-Nummer geht kein DATEV-Export.

1. Frag Eure Steuerberatung nach ihrem Kontenrahmen (zum Beispiel SKR 42 oder SKR 49) und nach der Länge der Sachkonten (meist 4 Stellen).
2. Buchhaltung → „Konten“.
3. Klick in der Spalte „DATEV“ auf das Feld des Kontos und trag die Nummer ein (4 bis 9 Ziffern).
4. Mach das für jedes Konto, auf das Ihr bucht. Die Nummer muss genau so viele Stellen haben wie unter Buchhaltung → „Export“ → „Länge der Sachkonten“ eingestellt.

Fehlen Nummern, zeigt die EÜR oben den Hinweis „… benutzte Konten haben noch keine DATEV-Nummer.“

### Eigenes Konto anlegen

1. Buchhaltung → „Konten“ → „Konto anlegen“.
2. „Nummer“ (3 bis 8 Ziffern), „Name“, „Art“ („Einnahmen“, „Ausgaben“, „Geldkonto“ oder „Sonstiges“), „Sphäre“ und optional „DATEV-Konto“.
3. „Anlegen“.

Den Namen eines Kontos änderst Du direkt in der Tabelle. Konten werden nie gelöscht:

- Ein **unbenutztes** Konto kannst Du „ausblenden“. Es verschwindet aus den Auswahllisten.
- Ein **benutztes** Konto kannst Du nur „stilllegen“. Es bleibt in alten Berichten. „reaktivieren“ holt es zurück.

### Sphären

Jede Buchungszeile gehört zu einer von vier Sphären:

- „Ideeller Bereich“ (Beiträge, Spenden, Zuschüsse, satzungsgemäße Arbeit)
- „Vermögensverwaltung“ (zum Beispiel Zinsen)
- „Zweckbetrieb“
- „Wirtschaftlicher Geschäftsbetrieb“ (zum Beispiel Verkauf und Bewirtung)

Jedes Konto hat eine **Vorgabe-Sphäre**. Beim Buchen kannst Du sie je Position ändern („Sphäre“ → „wie das Konto“ oder eine andere).

Die EÜR warnt, wenn die Einnahmen (brutto) im wirtschaftlichen Geschäftsbetrieb 80 % der Besteuerungsgrenze nach § 64 AO erreichen, und noch einmal, wenn sie darüber liegen. Die Grenze ist 45.000 € bis 2024 und 50.000 € ab 2025. Was das für Euch heißt, klärt die Steuerberatung.

### Steuersätze

Buchhaltung → „Konten“, unten im Abschnitt „Steuersätze“.

Angelegt sind „ohne USt“, 19 % und 7 % sowie die Sätze vom 1. Juli bis 31. Dezember 2020 (16 % und 5 %). OpenVerein nimmt beim Buchen automatisch den Satz, der am Datum gilt.

**Eigenen Satz anlegen:**

1. „Steuersatz anlegen“.
2. „Bezeichnung“, „Satz in %“, „Gültig ab“, optional „Gültig bis (optional)“.
3. „Umsatzsteuerkonto“ und/oder „Vorsteuerkonto“ wählen. Ein Satz über 0 % braucht mindestens eines davon.
4. „Anlegen“.

**Satz beenden:** In der Tabelle das Datum in der Spalte „bis“ setzen. Der Prozentsatz selbst ändert sich nie. Ein Ende vor der letzten Buchung mit diesem Satz lehnt OpenVerein ab.

### Kostenstellen

Die Programmschnittstelle (API) kennt Kostenstellen, und der DATEV-Export gibt sie als KOST2 mit. In der Oberfläche kannst Du Kostenstellen weder anlegen noch beim Buchen wählen. Das kann OpenVerein noch nicht.

## 5.4 Automatische Buchungen einrichten

Buchhaltung → „Einstellungen“ → Abschnitt „Zahlungen automatisch buchen“.

Hier legst Du fest, auf welche Konten OpenVerein bezahlte Rechnungen bucht:

| Feld | Vorgabe |
|---|---|
| „Bank (Standard)“ | 1100 Bank |
| „Kasse (Barzahlungen)“ | 1000 Kasse |
| „Mitgliedsbeiträge“ | 4000 Mitgliedsbeiträge |
| „Sonstige Rechnungen“ | 4400 Sonstige Einnahmen |
| „Mahngebühren“ | 4410 Mahngebühren |

Habt Ihr mehrere Bankkonten (unter „Bank“ angelegt), wählst Du für jedes ein eigenes Geldkonto oder „wie Bank (Standard)“.

Steht ein Feld auf „nicht buchen“, bleiben solche Zahlungen ungebucht. Dann lässt sich auch der Zeitraum nicht abschließen (siehe 5.6).

Das Konto, das bei „Kasse (Barzahlungen)“ steht, ist Eure **Barkasse**. Nur für dieses Konto prüft OpenVerein, dass der Bestand nie unter 0 fällt.

## 5.5 Das Journal: von Hand buchen

Buchhaltung → „Journal“.

Das Journal zeigt alle Buchungen im gewählten Zeitraum, die neuesten oben. Oben wählst Du ein Jahr oder ein Von-/Bis-Datum. Es werden höchstens 1.000 Buchungen gezeigt; wähl dann einen kürzeren Zeitraum.

Kleine Schilder zeigen, woher eine Buchung kommt: „Zahlung“, „Zahlung zurückgenommen“, „Storno“, „Beleg“, „Import“, „Spende“. Von Hand gebuchte haben kein Schild. Ein Klick auf eine Zeile öffnet die Buchung mit Soll, Haben, Sphäre und Steuersatz.

### Einnahme oder Ausgabe buchen

Nimm das für alles ohne Rechnung und ohne Lieferantenbeleg, zum Beispiel Zuschüsse oder Zinsen. Für Lieferantenrechnungen nimm lieber „Belege“ (5.7), dann ist die Datei gleich dabei.

1. Buchhaltung → „Journal“ → „Buchen“.
2. Oben „Einnahme“ oder „Ausgabe“ wählen.
3. „Datum“ (nicht in der Zukunft) und „Buchungstext“.
4. „Eingegangen auf“ bzw. „Bezahlt von“: das Geldkonto (Bank oder Kasse).
5. Je Position: „Betrag brutto“, „Einnahmenkonto“ bzw. „Ausgabenkonto“, „Umsatzsteuer“ („keine“ oder ein Satz), „Sphäre“ und optional „Text der Position (optional)“.
6. Andere Steuersätze oder Konten in einem Vorgang? „Weitere Position (anderer Steuersatz oder Konto)“.
7. „Buchen“.

OpenVerein rechnet aus dem Bruttobetrag Netto und Steuer heraus und bucht die Steuer auf das Konto des Steuersatzes. Soll und Haben musst Du nicht kennen.

### Geld zwischen eigenen Konten (Umbuchung)

Zum Beispiel: Du zahlst Bargeld aus der Kasse auf die Bank ein. Das ist keine Einnahme.

1. „Buchen“ → „Umbuchung“.
2. „Datum“, „Buchungstext“, „Von“, „Nach“, „Betrag“.
3. „Buchen“.

OpenVerein bucht über das Konto „Geldtransit“. In der EÜR erscheint dadurch nichts.

### Stornieren (Korrektur)

Gebuchtes bleibt unverändert. So korrigierst Du einen Fehler:

1. Im Journal die falsche Buchung anklicken.
2. „Stornieren …“ → „Ja, stornieren“. OpenVerein legt eine Gegenbuchung **mit heutigem Datum** an. Beide Buchungen verweisen aufeinander („storniert Nr. …“, „storniert durch Nr. …“).
3. Die richtige Buchung neu anlegen („Buchen“).

Nicht jede Buchung storniert man im Journal:

| Buchung kommt aus | Korrektur |
|---|---|
| einer Zahlung auf eine Rechnung | Zahlung bei der Rechnung oder im Kontoabgleich zurücknehmen |
| einem Beleg | den Beleg unter „Belege“ mit „Ungültig …“ ungültig machen |
| einer Spende | die Spende unter „Spenden“ mit „Ungültig …“ ungültig machen |
| einer Kontobewegung (Bank → „Abgleich“) | unter Bank bei der Bewegung zurücknehmen, siehe [Kapitel 4](04-bank-und-sepa.md) |

Das Storno-Datum lässt sich in der Oberfläche nicht wählen; es ist immer heute.

## 5.6 Zeitraum abschließen (GoBD-Sperrdatum)

Nach dem Monats- oder Jahresabschluss sperrst Du den Zeitraum. Danach nimmt OpenVerein mit einem Datum bis einschließlich zum Sperrdatum keine Buchung, kein Storno und keine Zahlung mehr an. Die Datenbank selbst prüft das.

1. Buchhaltung → „Einstellungen“ → Abschnitt „Zeitraum abschließen“.
2. „Sperren bis einschließlich“: Datum wählen. Es muss in der Vergangenheit liegen.
3. „Sperren“.

Kommt die Meldung „… Zahlungen bis zu diesem Tag sind noch nicht gebucht“, steht unter „Zahlungen automatisch buchen“ ein Feld auf „nicht buchen“. Wähl dort ein Konto und versuch es noch einmal.

**Wieder öffnen:** Ein früheres Datum (oder ein leeres Feld) eintragen. Dann erscheint „Begründung (der Zeitraum war schon abgeschlossen)“. Begründung schreiben, „Zeitraum wieder öffnen“ und mit dem Code aus Deiner Authenticator-App bestätigen. Das Protokoll speichert Deinen Namen und die Begründung.

## 5.7 Belege und Eingangsrechnungen

Buchhaltung → „Belege“.

Ein Beleg ist eine Rechnung oder Quittung eines Lieferanten. Er durchläuft diese Stände:

| Stand | Bedeutung | gebucht? |
|---|---|---|
| „offen“ | erfasst, noch nicht bezahlt | nein |
| „bezahlt“ | bezahlt und gebucht, Datum und Buchungsnummer stehen dabei | ja, am Zahltag |
| „ungültig“ | zurückgezogen, bleibt gespeichert | eine Zahlung dazu ist storniert |

Oben filterst Du nach „offen“, „bezahlt“, „ungültig“ oder „alle“. In der Spalte „Beleg“ öffnest Du die Datei mit „Beleg ansehen“ in einem neuen Tab. Dieselbe Spalte findest Du im Kassenbuch.

### Beleg erfassen

1. Buchhaltung → „Belege“ → „Beleg erfassen“.
2. Datei in das Feld ziehen oder „Datei wählen oder fotografieren“. Erlaubt sind PDF, Fotos und E-Rechnungen (ZUGFeRD, XRechnung als XML).
3. Bei einer E-Rechnung steht danach „E-Rechnung erkannt …: Angaben übernommen“. Lieferant, Nummer, Daten und Beträge je Steuersatz sind dann schon ausgefüllt. Prüf sie trotzdem.
4. „Von (Lieferant)“, „Rechnungsnummer“, „Belegdatum“, optional „Fällig am (optional)“.
5. Je Position: „Betrag brutto“, „Ausgabenkonto“, „Umsatzsteuer“, optional „Text (optional)“. Mehrere Steuersätze? „Weitere Position“.
6. Schon bezahlt, zum Beispiel bar oder mit Karte? Haken bei „Schon bezahlt (wird dann gleich gebucht)“ und „Bezahlt am“ und „Bezahlt von“ ausfüllen.
7. Optional „Notiz (optional)“, dann „Speichern“.

Gut zu wissen:

- Die Datei wird unverändert gespeichert, auch die XML einer E-Rechnung. Sie wird 8 Jahre ab Ende des Buchungsjahres aufbewahrt.
- OpenVerein warnt, wenn es vom selben Lieferanten schon einen Beleg mit derselben Nummer gibt oder dieselbe Datei schon zu einem Beleg gehört. Der Beleg ist dann trotzdem gespeichert; prüf, ob er doppelt ist.
- Die Sphäre einer Position ist immer die Vorgabe-Sphäre des Ausgabenkontos. Im Belegformular kannst Du sie nicht ändern.
- Gutschriften von Lieferanten und Rechnungen in fremder Währung liest OpenVerein nicht aus. Positionen mit negativem Betrag gibt es nicht. Eine Lieferanten-Gutschrift kann OpenVerein noch nicht als Beleg erfassen. Frag Eure Steuerberatung, wie Ihr sie buchen sollt.
- Einen offenen Beleg ändern kann die Oberfläche noch nicht (die API kann es). Mach ihn „Ungültig …“ und erfasse ihn neu.

### Beleg bezahlen und buchen

1. In der Liste „offen“ beim Beleg auf „Bezahlt …“.
2. „Bezahlt am“ (nicht in der Zukunft) und „Bezahlt von“ (Bank oder Kasse).
3. „Buchen“.

OpenVerein bucht die Ausgabe am Zahltag (Abflussprinzip). Den Steuersatz nimmt es nach dem Belegdatum. Ein bezahlter Beleg ist fest.

### Beleg und Kontobewegung: keine Verknüpfung

Wichtig: **Ein Beleg ist nicht mit einer Bewegung auf dem Kontoauszug verknüpft.** OpenVerein ordnet einen Beleg nie einer Kontobewegung zu, weder automatisch noch von Hand.

Wenn Du einen Beleg mit „Bezahlt …“ von der Bank buchst und später den Kontoauszug einliest, steht dieselbe Abbuchung unter Bank → „Abgleich“ noch einmal als offen. Bucht Ihr sie dort ein zweites Mal auf ein Ausgabenkonto, steht die Ausgabe doppelt in der EÜR.

So machst Du es richtig:

1. Beleg unter „Belege“ mit „Bezahlt …“ von der Bank buchen.
2. Nach dem Einlesen des Kontoauszugs unter Bank → „Abgleich“ die passende Abbuchung suchen.
3. Bei „Ohne Rechnung abhaken“ eine Notiz eintragen, zum Beispiel „Beleg Stadtwerke, Buchung Nr. 57“, und „Abhaken“. Abhaken bucht nichts.

Den Abgleich selbst beschreibt [Kapitel 4](04-bank-und-sepa.md).

### Beleg ungültig machen

1. Beim Beleg auf „Ungültig …“.
2. „Grund“ eintragen (mindestens 5 Zeichen), dann „Ungültig machen“.

Der Beleg bleibt gespeichert. War er bezahlt, storniert OpenVerein die Buchung mit einer Gegenbuchung vom heutigen Tag.

### Eigenbeleg (wenn es keinen Beleg gibt)

Für Ausgaben ohne fremden Beleg, etwa Parkautomat oder Trinkgeld.

1. Buchhaltung → „Belege“ → „Eigenbeleg“.
2. „Datum“, „Betrag“, „Wofür“, „An wen gezahlt“.
3. „Warum es keinen Beleg gibt“ (mindestens 10 Zeichen).
4. „Ausgabenkonto“, „Unterschrift (Name)“ und „Bezahlt von“ (Vorgabe ist die Kasse).
5. „Eigenbeleg erstellen“.

OpenVerein erzeugt das PDF, bewahrt es auf und bucht die Ausgabe sofort am angegebenen Datum. Einen Steuersatz hat ein Eigenbeleg nicht.

## 5.8 Kassenbuch (Barkasse)

Buchhaltung → „Kassenbuch“.

Das Kassenbuch zeigt ein Geldkonto chronologisch: „Nr.“, „Datum“, „Text“, „Einnahme“, „Ausgabe“, „Bestand“, mit „Anfangsbestand“ und „Endbestand“. Oben wählst Du das Konto (Vorgabe: die Barkasse) und den Zeitraum. „Als PDF“ lädt das Kassenbuch als PDF.

Das Kassenbuch hat **kein eigenes Eingabeformular**. Es zeigt alles, was auf dem Kassenkonto gebucht ist:

- Bareinnahmen und -ausgaben: „Journal“ → „Buchen“ mit „Eingegangen auf“ bzw. „Bezahlt von“ = Kasse.
- Belege und Eigenbelege, die Du „Bezahlt von“ der Kasse buchst.
- Barzahlungen auf Rechnungen („Zahlung erfassen“ bei der Rechnung).
- Bargeldspenden („Eingegangen auf“ = Kasse).
- Einzahlung auf die Bank: „Buchen“ → „Umbuchung“ von Kasse nach Bank.

Die Kasse kann nie ins Minus laufen. Eine Ausgabe, die den Bestand an diesem Tag oder später unter 0 drücken würde, lehnt OpenVerein mit „Die Kasse würde ins Minus rutschen.“ ab. Erfasse dann zuerst die fehlenden Einnahmen.

**Anfangsbestand:** Den Bargeldbestand vom Start mit OpenVerein kannst Du nicht eintragen. Eine Eröffnungsbuchung gibt es nicht. Das kann OpenVerein noch nicht. Das gilt auch für den Anfangssaldo der Bankkonten: Den Saldo unter Bank → „Bankkonto anlegen“ kennt nur der Bankbereich, nicht die Buchhaltung. Kassenbuch, Kassenbericht und Summen in der Buchhaltung beginnen deshalb im ersten Jahr bei 0 €.

## 5.9 Auslagen von Mitgliedern (Portal)

Mitglieder reichen Auslagen selbst im Mitgliederportal ein.

**Im Portal (Mitglied):**

1. Portal → „Auslagen“.
2. „Wofür“, „Bezahlt am“, „Betrag“, „Kontoinhaber:in“, „IBAN für die Erstattung“, „Beleg (PDF oder Foto)“ (höchstens 10 MB).
3. „Einreichen“. Unter „Eingereicht“ sieht das Mitglied den Stand: „Eingereicht“, „Angenommen“ oder „Abgelehnt“ mit Begründung.

**In der Verwaltung (Kasse):**

1. Buchhaltung → „Belege“. Gibt es neue Auslagen, steht oben der Kasten „Eingereichte Auslagen“ mit Name, Zweck, Datum, Betrag und IBAN. Mit „Beleg ansehen“ öffnest Du den eingereichten Beleg.
2. **Annehmen:** „Annehmen …“ → „Ausgabenkonto“ wählen → „Annehmen“. Daraus wird ein offener Beleg mit der Datei des Mitglieds.
3. Überweise den Betrag im Online-Banking. Eine Überweisungsdatei für Auslagen erzeugt OpenVerein nicht. Das kann OpenVerein noch nicht.
4. Den neuen Beleg mit „Bezahlt …“ von der Bank buchen (5.7) und die Abbuchung später im Abgleich abhaken.
5. **Ablehnen:** „Ablehnen …“ → „Begründung für das Mitglied“ → „Ablehnen“.

Hat das Mitglied eine E-Mail-Adresse, bekommt es die Entscheidung per E-Mail. Beim Annehmen kannst Du in der Oberfläche keinen Steuersatz wählen; die Auslage wird ohne Vorsteuer gebucht.

## 5.10 Übungsleiter- und Ehrenamtspauschale

Buchhaltung → „Pauschalen“.

Die Seite zeigt je Person und Jahr: „Gezahlt“, „Anderswo“, „Grenze“, „Rest“. Die steuerfreien Grenzen hinterlegt OpenVerein selbst:

| ab Jahr | Übungsleiterpauschale | Ehrenamtspauschale |
|---|---|---|
| 2013 | 2.400 € | 720 € |
| 2021 | 3.000 € | 840 € |
| 2026 | 3.300 € | 960 € |

**Wichtig:** Die Seite „Pauschalen“ ist eine Übersicht. Sie bucht nichts. Die Auszahlung buchst Du zusätzlich als Ausgabe (zum Beispiel „Buchen“ → „Ausgabe“ auf 6000 Übungsleitung).

**Zahlung festhalten:**

1. „Pauschale erfassen“.
2. „Person suchen“ (Name oder Nummer) → „wählen“. Es werden nur Mitglieder gefunden.
3. „Art“: „Übungsleiterpauschale“ oder „Ehrenamtspauschale“.
4. „Gezahlt am“, „Betrag“, „Wofür“.
5. „Erfassen“. Liegt die Summe über der Grenze, zeigt OpenVerein eine Warnung; die Zahlung ist trotzdem gespeichert.

**Erklärung der Person** (was sie schon in anderen Vereinen bekommt):

1. In der Zeile „Details …“.
2. „Anderswo genutzt“ und „Erklärt am“, dann „Erklärung speichern“.

In „Details …“ macht „Löschen“ eine falsch erfasste Zahlung ungültig. Sie bleibt als Nachweis gespeichert und zählt nicht mehr. Es gibt keine Rückfrage.

Pauschalen für Personen, die nicht Mitglied sind, kannst Du hier nicht erfassen. Das kann OpenVerein noch nicht.

## 5.11 Haushaltsplan (Plan und Ist)

Buchhaltung → „Haushaltsplan“.

Für jedes Einnahmen- und Ausgabenkonto stehen „Plan“, „Ist“ (netto gebucht) und „Abweichung“. Mehr ausgegeben oder weniger eingenommen als geplant wird markiert.

1. Oben das Jahr wählen.
2. Planwerte in die Spalte „Plan“ tippen. Ein leeres Feld entfernt den Plan für das Konto.
3. Oder „Ist … als Plan übernehmen“: setzt die gebuchten Werte des Vorjahres als Plan ein.
4. „Plan speichern“.

Einen PDF-Export des Haushaltsplans gibt es nicht. Das kann OpenVerein noch nicht.

## 5.12 EÜR und Kassenbericht

Buchhaltung → „EÜR“.

1. Oben das Jahr oder einen Zeitraum wählen.
2. Ganz oben stehen **Hinweise**, zum Beispiel:
   - „… Kontobewegungen im Zeitraum noch nicht zugeordnet: Die EÜR ist unvollständig.“
   - „… benutzte Konten haben noch keine DATEV-Nummer.“
   - die Warnung zur Besteuerungsgrenze im wirtschaftlichen Geschäftsbetrieb.
3. Darunter „Einnahmen“, „Ausgaben“, „Überschuss“, dann „Nach Sphären“ und „Nach Konten“ (netto). Umsatzsteuer und Vorsteuer stehen getrennt darunter.
4. „Als CSV“ lädt die Tabelle nach Konten.

Einen Hinweis auf Buchungen ohne Beleg gibt es nicht. Ein Klick auf eine Kontonummer öffnet das Journal für den Zeitraum, aber nicht nur für dieses Konto. EÜR als PDF oder Excel gibt es nicht, nur als CSV.

**Kassenbericht für die Mitgliederversammlung:**

1. Buchhaltung → „EÜR“, Zeitraum im gewünschten Jahr wählen.
2. „Kassenbericht 2026 (PDF)“ (die Jahreszahl ist die des Von-Datums).

Das PDF enthält: Bestände je Geldkonto am 1. Januar und 31. Dezember, Ergebnis nach Sphären, Einnahmen und Ausgaben nach Konten, die Hinweise der EÜR und eine Zeile für Ort, Datum und Unterschrift. Es gilt immer für das Kalenderjahr. Zu den Beständen im ersten Jahr siehe 5.8 („Anfangsbestand“).

## 5.13 Spenden und Zuwendungsbestätigungen

Menü „Spenden“, mit den Reitern „Spenden“, „Bestätigungen“, „Einstellungen“.

### Einmal einrichten

1. Spenden → „Einstellungen“.
2. Oben „Freistellungsbescheid“ oder „Feststellung nach § 60a AO“ wählen.
3. „Finanzamt“, „Steuernummer“, „Datum des Bescheids“, bei Freistellung „Veranlagungszeitraum“.
4. „Begünstigte Zwecke (wie im Bescheid)“ wörtlich abschreiben.
5. „Unterschrift: Name und Funktion“. Das gilt für Bestätigungen, die Ihr von Hand unterschreibt. Mit aufgedruckter Unterschrift steht der Name, der bei der Unterschrift hinterlegt ist.
6. „Speichern“.

**Muss jede Bestätigung von Hand unterschrieben werden?** Nein. R 10b.1 Abs. 4 EStR erlaubt eine maschinell erstellte Zuwendungsbestätigung ohne eigenhändige Unterschrift, wenn Ihr dem Finanzamt die Nutzung eines maschinellen Verfahrens **angezeigt** habt. Eine Genehmigung braucht es nicht, die Anzeige genügt. Mit ihr bestätigt Ihr unter anderem, dass die Bestätigungen dem amtlichen Vordruck entsprechen, den Hinweis auf die Anzeige tragen, das Verfahren gegen unbefugten Eingriff gesichert ist und Buchung und Bestätigung zusammenhängen und abstimmbar sind — all das trifft auf OpenVerein zu, weil Bestätigungen nur aus gebuchten Spenden entstehen, unveränderlich gespeichert werden und im Protokoll stehen.

So schaltet Ihr es ein:

1. Einstellungen → Verein → „Unterschrift“: ein Bild der Unterschrift hochladen oder auf dem Schirm zeichnen (siehe 2.10.3).
2. Darunter „Name der Person, die unterschrieben hat“ eintragen, zum Beispiel „Erika Mustermann, Vorsitzende“. Dieser Name steht auf der Bestätigung neben der Unterschrift. Ohne ihn druckt OpenVerein keine Unterschrift, und ein neues Bild löscht den Namen, damit er nie zu einer fremden Unterschrift gehört.
3. Spenden → „Einstellungen“ → „Maschinelles Verfahren angezeigt am“: das Datum Eurer Anzeige eintragen. Das Feld gehört bei jedem Speichern dazu; leer lassen heißt „nicht angezeigt“.
4. „Speichern“.

Ab dann trägt jede neue Bestätigung über **Geld**zuwendungen die Unterschrift und darunter den vorgeschriebenen Satz „Die Nutzung eines maschinellen Verfahrens … wurde dem zuständigen Finanzamt angezeigt“. Das Datum selbst steht nicht auf der Bestätigung; der Wortlaut der Richtlinie verlangt nur die Angabe, dass angezeigt wurde. Fehlt das Datum in den Einstellungen, passiert nichts — auch dann nicht, wenn eine Unterschrift hinterlegt ist. Das ist Absicht: eine aufgedruckte Unterschrift ohne die Anzeige macht die Bestätigung formell fehlerhaft.

**Sachzuwendungen und Aufwandsspenden bleiben außen vor.** R 10b.1 Abs. 4 Satz 3 nimmt sie ausdrücklich aus; OpenVerein druckt auf diesen Bestätigungen keine Unterschrift, sie werden weiter von Hand unterschrieben. Schon ausgestellte Bestätigungen ändern sich nie — sie liegen als festes PDF im Verein.

Außerdem braucht der Verein eine Anschrift unter Einstellungen → „Verein“.

OpenVerein stellt keine Bestätigung aus, wenn diese Angaben fehlen oder der Bescheid zu alt ist: Freistellungsbescheid älter als 5 Jahre, Feststellungsbescheid älter als 3 Jahre (§ 63 Abs. 5 AO).

### Geldspende erfassen

1. Spenden → „Spende erfassen“.
2. Spender:in suchen (Mitglieder und frühere Spender:innen) → „wählen“. Oder „Neu: Name und Anschrift eingeben“ (Person oder Firma, Anschrift, optional E-Mail).
3. „Geld“ wählen.
4. „Datum der Zuwendung“ und „Betrag“.
5. „Eingegangen auf“ und „Einnahmenkonto“ (Vorgabe 4100 Spenden):
   - Bar oder noch nicht gebucht: Geldkonto wählen. OpenVerein bucht die Spende sofort.
   - Schon über den Kontoabgleich gebucht: „Nicht buchen“. Sonst steht die Spende doppelt in der EÜR.
6. „Erfassen“.

Wie beim Beleg gilt: **Eine Spende ist nicht mit der Kontobewegung verknüpft.** Ist eine Überweisung eingegangen, buch sie entweder im Abgleich (Kapitel 4) und erfasse die Spende hier mit „Nicht buchen“, oder buch sie hier und hake die Bewegung im Abgleich ab.

### Aufwandsspende

Jemand verzichtet auf die Erstattung von Auslagen. Es fließt kein Geld.

1. „Spende erfassen“ → „Geld“.
2. Haken bei „Verzicht auf Erstattung von Aufwendungen (Aufwandsspende, es fließt kein Geld)“.
3. „Erfassen“. Gebucht wird nichts.

### Sachspende

1. „Spende erfassen“ → „Sache“.
2. „Datum der Zuwendung“ und „Wert“.
3. „Genaue Bezeichnung (Alter, Zustand, Kaufpreis usw.)“. Sie muss in das Feld der Bestätigung passen (etwa drei Zeilen).
4. „Herkunft laut Spender:in“: „Privatvermögen“, „Betriebsvermögen (Entnahmewert inkl. USt.)“ oder „Keine Angabe trotz Nachfrage“.
5. Haken bei „Unterlagen zur Wertermittlung liegen vor (z. B. Rechnung, Gutachten)“, wenn das stimmt. Bei Privatvermögen ist das Pflicht für die Bestätigung.
6. „Erfassen“.

Sachspenden werden nicht gebucht. Jede bekommt eine eigene Bestätigung, nie eine Sammelbestätigung.

### Zuwendungsbestätigung ausstellen

Ausgestellt wird im Reiter „Spenden“, nicht unter „Bestätigungen“.

- **Einzeln:** In der Zeile der Spende „Bestätigen“.
- **Ganzes Jahr:** Jahr oben wählen, dann „Jahresbestätigungen 2026 ausstellen“. Je Person werden alle Geldspenden des Jahres ohne Bestätigung zu einer Bestätigung (eine Spende: Einzelbestätigung, mehrere: Sammelbestätigung). Jede Sachspende bekommt eine eigene.

Gut zu wissen:

- Die Jahresbestätigungen werden **sofort** ausgestellt, ohne Vorschau. Prüf vorher die Liste.
- Wer übersprungen wurde, steht in der Meldung mit Grund, zum Beispiel „Für … fehlt die Anschrift.“
- Nummern laufen lückenlos im Format ZB-JJJJ-0001. Das PDF nach amtlichem Muster wird einmal erzeugt und nie geändert.
- Eine Spende steht nie auf zwei gültigen Bestätigungen.
- Für eine Spende, die im wirtschaftlichen Geschäftsbetrieb gebucht ist (zum Beispiel Sponsoring), stellt OpenVerein keine Bestätigung aus.

Das PDF öffnest Du mit einem Klick auf die Nummer.

### Bestätigungen verschicken

Du brauchst dafür Schreibrecht für „Spenden“ und „Kommunikation“.

1. Spenden → „Bestätigungen“, Jahr wählen. Die Liste zeigt Bestätigungen, die in diesem oder im folgenden Jahr ausgestellt wurden.
2. „Bestätigungen verschicken“ → „Ja, verschicken“.
3. OpenVerein schickt jede gültige Bestätigung einmal per E-Mail mit PDF. Schon verschickte werden nicht noch einmal geschickt.
4. Wer Briefe bevorzugt, keine E-Mail-Adresse hat oder dessen Adresse unzustellbar ist, wird gezählt. „Briefe als PDF“ lädt alle diese Bestätigungen als ein PDF zum Drucken.

### Fehler korrigieren

- **Bestätigung falsch** (zum Beispiel Name falsch geschrieben): Spenden → „Bestätigungen“ → „Stornieren …“ → „Grund“ → „Stornieren“. Sie bleibt mit Nummer und PDF als „storniert“ gespeichert. Fordere das Original zurück. Danach kannst Du die Spende neu bestätigen; sie bekommt eine neue Nummer.
- **Spende falsch erfasst:** Spenden → in der Zeile „Ungültig …“ → „Grund“ → „Ungültig machen“. Geht nur, solange keine gültige Bestätigung existiert. Eine Buchung dazu wird storniert.

## 5.14 Jahresabschluss und Übergabe an die Steuerberatung

### Checkliste

1. Alle Kontoauszüge des Jahres eingelesen und abgeglichen ([Kapitel 4](04-bank-und-sepa.md)). Die EÜR zeigt keinen Hinweis „noch nicht zugeordnet“ mehr.
2. Alle offenen Belege geprüft: bezahlt gebucht oder ungültig gemacht.
3. Kasse gezählt und mit dem Endbestand im Kassenbuch verglichen. Kassenbuch „Als PDF“ ablegen.
4. Spenden des Jahres bestätigt und verschickt.
5. Buchhaltung → „EÜR“ prüfen, „Kassenbericht … (PDF)“ für die Mitgliederversammlung laden.
6. DATEV-Export erstellen (unten).
7. Sperrdatum auf den 31.12. setzen (5.6).

### DATEV-Export

Buchhaltung → „Export“ → „DATEV für die Steuerberatung“.

**Einmal einrichten:**

1. „Beraternummer“ und „Mandantennummer“ (von der Steuerberatung).
2. „Länge der Sachkonten“ (Vorgabe 4) und „Wirtschaftsjahr beginnt im Monat“ (Vorgabe 1).
3. „Speichern“.
4. Alle benutzten Konten brauchen eine DATEV-Nummer mit genau dieser Länge (5.3).

**Exportieren:**

1. Von- und Bis-Datum wählen. Ein Export umfasst höchstens ein Wirtschaftsjahr.
2. „Nur Neues“ (nur Buchungen, die noch in keinem Export waren) oder „Alles im Zeitraum“.
3. „Exportieren“.
4. „ZIP herunterladen“. Frühere Exporte stehen darunter mit „Herunterladen“.

Fehlen DATEV-Nummern, bricht der Export ab und nennt die Konten, mit dem Link „Zum Kontenplan“.

Die Sphäre geht als KOST1 mit (1 ideell, 2 Vermögensverwaltung, 3 Zweckbetrieb, 4 wirtschaftlich). Steuer steht in eigenen Zeilen auf den Steuerkonten, ohne BU-Schlüssel. Macht vor dem ersten echten Export mit der Steuerberatung eine Test-Übernahme.

Nach dem Export bietet OpenVerein „Sperrdatum auf … setzen“ an. Der Link führt zu den Einstellungen; das Datum trägst Du dort selbst ein.

**Was nicht im DATEV-ZIP ist:** Das ZIP enthält nur den Buchungsstapel (EXTF 700). Belegdateien, Personenstammdaten (Debitoren/Kreditoren) und Zuwendungsbestätigungen sind nicht dabei. Das kann OpenVerein noch nicht.

### Paket für die Betriebsprüfung (GoBD Z3)

Buchhaltung → „Export“ → Abschnitt „Betriebsprüfung“ → „Paket 2025“ oder „Paket 2026“.

Das Paket enthält index.xml im Beschreibungsstandard und Tabellen für Buchungen, Buchungszeilen, Konten, Rechnungen und Debitoren. Gibt es im Wirtschaftsjahr Beitragsforderungen ohne Rechnung, enthält das Paket zusätzlich `beitraege.csv` mit deren Referenzen, Dokumentenarten und Stornos. Belege sind nicht als Tabelle dabei. Jeder Abruf wird protokolliert.

### Gesamtexport (alles, auch alle Dateien)

Einstellungen → „Gesamtexport“ → „Gesamtexport erstellen“. Nur für Admins, mit zweitem Faktor.

Der Export läuft im Hintergrund. Er enthält alle Daten als JSON-Lines und CSV sowie **alle gespeicherten Dateien**, also auch die Belegdateien. Die Dateien heißen dort nach ihrer Prüfsumme; die Originalnamen stehen in `data/file.jsonl` und `data/file.csv`. Er liegt 7 Tage bereit. Das Format beschreibt `docs/export-schema.md`.

Das ist zurzeit der einzige Weg, alle Belegdateien auf einmal herauszuholen.

### Was Du der Steuerberatung gibst

- DATEV-Buchungsstapel des Jahres (ZIP aus „Export“).
- Die Belege. Entweder einzeln aus „Belege“ (Spalte „Beleg“) oder aus dem Gesamtexport.
- Kassenbuch als PDF.
- EÜR als CSV und den Kassenbericht als PDF.
- Bei Bedarf das Z3-Paket.

Besser: Leg der Steuerberatung einen eigenen Zugang an. Einstellungen → „Zugänge“ → „Zugang anlegen“ → Name und E-Mail → „Anlegen und Link erzeugen“, dann die Rolle „Steuerberatung“ geben. Für die Kassenprüfung gibt es die Rolle „Kassenprüfung“. Beide Rollen können nur lesen und brauchen einen zweiten Faktor. Die Steuerberatung kann damit vorhandene DATEV-Exporte und das Z3-Paket selbst herunterladen, aber keinen neuen DATEV-Export erstellen.

Für die GoBD-Verfahrensdokumentation gibt es eine Vorlage: `docs/verfahrensdokumentation.md`.

## 5.15 Daten aus DATEV übernehmen (Umstieg)

**Buchhaltung → „Import“.** Für den Wechsel nach OpenVerein: erst der Kontenplan, dann Saldenvortrag und Buchungen des laufenden Jahres. Beide Importe laufen **zuerst als Probelauf**; gebucht wird nur, was Du danach bestätigst.

### Kontenplan

Eine CSV mit den Spalten Konto, Bezeichnung, Art, Sphäre, DATEV-Konto, aktiv und ausgeblendet. DATEV-Kontenbeschriftungen gehen auch. Den vorhandenen Stand holst Du mit „Kontenplan als CSV“ heraus, änderst ihn in der Tabellenkalkulation und lädst ihn wieder hoch — so hast Du die richtigen Spalten.

1. „Kontenplan-Datei (CSV)“ wählen → „Probelauf“.
2. Der Probelauf zählt „neu“, „geändert“, „unverändert“, „Konflikte“ und „mit Fehlern“, und listet unter „Das ändert sich“ jede Zeile mit altem und neuem Wert.
3. „… Konten übernehmen“.

Der Import **legt Konten an** und ändert Bezeichnung, Sphäre und DATEV-Nummer. Er **löscht nie ein Konto** und **ändert keine Kontoart**. Spalten, für die OpenVerein kein Feld hat, nennt der Probelauf unter „Nicht übernommen, weil OpenVerein dafür kein Feld hat“.

### DATEV-Buchungsstapel

Ein Buchungsstapel im Format **EXTF** — aus DATEV, von Deiner Steuerberatung oder aus dem alten Programm.

**Vorher:** Trag die DATEV-Nummern im Kontenplan ein (5.3). Konten werden über diese Nummer gefunden; ohne sie scheitern die Zeilen.

1. „Buchungsstapel (EXTF_….csv)“ wählen → „Probelauf“.
2. Oben stehen Zeitraum, Berater und Mandant aus dem Dateikopf, dazu „zu buchen“, „Summe“, „schon importiert“ und „mit Fehlern“. Unter „… Buchungen ansehen“ kannst Du jede Zeile einzeln prüfen.
3. „… Buchungen über … € importieren“.

Was OpenVerein dabei tut:

- Der **Saldenvortrag auf 9000** landet auf dem Konto „Saldenvorträge“ und zählt nicht zur EÜR. Fehlt es, zeigt der Probelauf es als „Neues Konto“; angelegt wird es erst beim Import.
- **Zahlungen von Debitoren** landen auf der offenen Rechnung über genau diesen Betrag, sonst auf Geldtransit.
- Die Buchungen stehen danach im Journal mit der Herkunft **„Import“**.

Zwei Warnungen nimm ernst:

- „Diese Datei wurde am … schon importiert.“ Schon gebuchte Zeilen werden übersprungen, aber prüf, ob Du wirklich dieselbe Datei meinst.
- „… Buchungen fallen in einen Zeitraum, für den schon ein Kontoauszug eingelesen ist.“ Dann stünde alles doppelt im Journal. **Importiere nur Zeiträume, die Du nicht auch als Kontoauszug einliest** ([Kapitel 4](04-bank-und-sepa.md), 4.3).

### Import zurücknehmen

Unter „Bisherige Importe“ steht jeder Lauf mit Datum und Anzahl. „Zurücknehmen“ storniert alle Buchungen des Laufs auf ihr Datum; der Lauf bekommt die Marke „zurückgenommen“. Liegt auch nur eine Buchung im abgeschlossenen Zeitraum, steht dort „Zeitraum abgeschlossen“ und es geht nicht mehr (5.6).

---

## 5.16 Häufige Fragen

**Ich habe eine Rechnung gebucht, aber sie steht nicht in der EÜR.**
Ausgangsrechnungen stehen erst in der EÜR, wenn sie bezahlt sind (Zuflussprinzip). Eingangsbelege erst, wenn Du sie mit „Bezahlt …“ gebucht hast.

**Eine Ausgabe steht doppelt in der EÜR.**
Wahrscheinlich hast Du den Beleg mit „Bezahlt …“ gebucht und dieselbe Abbuchung im Bank-Abgleich noch einmal gebucht. Nimm die Buchung im Abgleich zurück und hake die Bewegung stattdessen ab (5.7).

**Ich kann eine Buchung nicht stornieren.**
Sie kommt aus einer Zahlung, einem Beleg, einer Spende oder dem Bank-Abgleich. Korrigiere sie dort (Tabelle in 5.5). Oder sie liegt vor dem Sperrdatum.

**„Die Kasse würde ins Minus rutschen.“**
Es fehlen Bareinnahmen vor diesem Tag. Buch sie zuerst. Zum Anfangsbestand siehe 5.8.

**Wie trage ich den Kassenbestand oder Kontostand vom Start ein?**
Das kann OpenVerein noch nicht (5.8).

**Der DATEV-Export bricht ab.**
Entweder fehlen „Beraternummer“ und „Mandantennummer“, oder ein benutztes Konto hat keine DATEV-Nummer mit der eingestellten Länge. Die Meldung nennt die Konten.

**Ich habe einen Tippfehler in einer Zuwendungsbestätigung.**
Bestätigung stornieren, Original zurückfordern, Spende neu bestätigen (5.13).

**„Der Bescheid ist zu alt für Zuwendungsbestätigungen.“**
Trag unter Spenden → „Einstellungen“ den aktuellen Bescheid ein.

**Wie buche ich eine Übungsleiterpauschale?**
Zweimal: als Ausgabe im Journal (oder per Beleg) und zur Kontrolle der Grenze unter „Pauschalen“ (5.10).

**Kann ich Kostenstellen oder Projekte auswerten?**
In der Oberfläche nicht. Das kann OpenVerein noch nicht.

**Wo sehe ich, wer was gebucht hat?**
Im Journal steht der Name in der Buchung. Alle Änderungen stehen unter Einstellungen → „Protokoll“.


---

# 6. Mit KI arbeiten: MCP, API und Automatisierung

Du kannst eine KI auf drei Arten bei der Vereinsarbeit einsetzen:

| Weg | Was die KI kennt | Was Du brauchst |
|---|---|---|
| A: Anleitung an die KI geben | Diese Anleitung, aber keine Vereinsdaten | Nur einen KI-Chat |
| B: KI direkt mit Deinem Verein verbinden (MCP) | Die Daten, die Du selbst in OpenVerein siehst | Claude Code, claude.ai oder ChatGPT und Deine Anmeldung |
| C: API, Kommandozeile `ov` und Webhooks | Was Dein Skript abruft | Etwas Technik: ein Token und ein Skript |

Fang mit A an. Wenn Du mehr willst, nimm B und zuerst nur „Nur lesen“.

## Weg A: Die Anleitung an eine KI geben

Die KI bekommt keine Daten Deines Vereins. Sie kennt nur die Anleitung und kann Dir erklären, wie OpenVerein funktioniert.

1. Lade die Datei `docs/anleitung/openverein-komplett.md` herunter. Sie enthält alle Kapitel dieser Anleitung in einer Datei.
   Du findest sie im Projekt auf GitHub: https://github.com/KI-Klub-Werder-e-V/openverein/tree/main/docs/anleitung
2. Öffne Deinen KI-Chat, zum Beispiel ChatGPT, Claude oder Le Chat.
3. Hänge die Datei an den Chat an. Kann Dein KI-Chat Webseiten lesen, reicht auch der GitHub-Link.
4. Stell Deine Frage.

Beispiele:

- „Hier ist die Anleitung zu OpenVerein. Erklär mir Schritt für Schritt, wie ich den Jahresbeitrag für alle Mitglieder abrechne und per Lastschrift einziehe.“
- „Ein Mitglied tritt zum Jahresende aus. Was muss ich in OpenVerein tun, und was passiert mit seinen offenen Rechnungen?“
- „Ich bin neue Kassenwartin. Mach mir eine Checkliste für den ersten Monat, nur mit Funktionen, die laut Anleitung in OpenVerein vorhanden sind.“
- „Wie stelle ich eine Zuwendungsbestätigung für eine Spende aus? Nenn mir die genauen Menüpunkte.“
- „Wir wollen, dass Mitglieder ihre Adresse selbst ändern. Geht das im Mitgliederportal, und wo schalte ich es ein?“

Tipp: Schreib dazu „Antworte nur mit dem, was in der Anleitung steht. Wenn etwas fehlt, sag es.“ Dann erfindet die KI seltener Menüpunkte.

Gib bei diesem Weg keine Mitgliederlisten oder Kontodaten in den Chat. Die Anleitung reicht für Fragen zur Bedienung.

## Weg B: Die KI mit Deinem Verein verbinden (MCP)

OpenVerein hat einen MCP-Server. MCP ist ein offener Standard, über den KI-Programme auf andere Dienste zugreifen. Die Adresse ist immer die Adresse Deines Vereins mit `/mcp` am Ende, zum Beispiel `https://verein.example.org/mcp`.

Die KI handelt dann als Du:

- Sie sieht genau das, was Du in der Vereinsverwaltung oder im Mitgliederportal siehst, nicht mehr.
- Sie darf nur ändern, was Du ändern darfst, und nur, wenn Du „Lesen und ändern“ erlaubt hast.
- Jeder Aufruf steht in Deiner Liste unter „Agenten“.

Zum Ausprobieren ohne echte Daten gibt es die öffentliche Demo: `https://klub2.ki-klub-werder.de`.

### Voraussetzungen

- **Vereinsverwaltung:** Du brauchst die Anmeldung mit zweitem Faktor (Authenticator-App). Beim Erlauben fragt OpenVerein nach Deinem Code. Ohne zweiten Faktor bricht die Verbindung mit „Dafür brauchst Du die Anmeldung mit zweitem Faktor.“ ab. Richte ihn unter „Einstellungen → Sicherheit“ ein.
- **Mitglied:** Du meldest Dich wie immer im Mitgliederportal mit dem Code per E-Mail an.
- **Eigener Server:** claude.ai und ChatGPT verbinden sich von ihren eigenen Servern aus. Dein OpenVerein muss deshalb aus dem Internet über HTTPS erreichbar sein, und `PUBLIC_URL` muss genau diese Adresse sein. Claude Code verbindet sich von Deinem Rechner aus. Dafür reicht es, wenn Dein Rechner den Server erreicht.

### Mit Claude Code

1. Installiere das Plugin in Claude Code:

   ```
   /plugin marketplace add KI-Klub-Werder-e-V/openverein
   /plugin install openverein@openverein
   ```

   Ab Claude Code 2.1.275 geht es auch in einem Schritt: `/plugin install openverein --marketplace KI-Klub-Werder-e-V/openverein`.

2. Gib auf Nachfrage die Adresse Deines Vereins ein, ohne `/mcp`, zum Beispiel `https://verein.example.org`.
   Ändern kannst Du sie später mit `/plugin configure openverein@openverein`. Danach meldest Du Dich neu an.
3. Gib `/mcp` ein, wähle „openverein“ und starte die Anmeldung.
4. Melde Dich im Browser an (siehe „So läuft die Anmeldung“).
5. Stell Deine Frage, zum Beispiel „Welche Rechnungen sind bei mir offen?“.

Das Plugin bringt Claude außerdem bei, wie OpenVerein funktioniert: vor Änderungen erst lesen, dann fragen, Beträge in Cent.

Ohne Plugin geht es auch direkt:

```
claude mcp add --transport http openverein https://verein.example.org/mcp
```

### Mit claude.ai oder ChatGPT

Beide können eigene MCP-Server als „Connector“ einbinden. Die Menüs ändern sich bei den Anbietern oft. Such in den Einstellungen nach „Connectors“ oder „Konnektoren“ und dort nach einem eigenen („benutzerdefinierten“) Connector.

1. Lege einen eigenen Connector an.
2. Gib als Adresse `https://<Adresse Deines Vereins>/mcp` ein.
3. Lass das Feld für Client-ID und Secret leer. OpenVerein meldet den Client selbst an.
4. Verbinde den Connector. Es öffnet sich OpenVerein im Browser.
5. Melde Dich an und erlaube den Zugriff (siehe unten).

Ob und wie Du eigene Connectors nutzen darfst, hängt von Deinem Tarif beim KI-Anbieter ab.

### So läuft die Anmeldung

1. Prüf zuerst, dass der Browser die Adresse Deines Vereins zeigt. Gib Deine Zugangsdaten nur dort ein.
2. Bist Du noch nicht angemeldet, fragt OpenVerein „KI-Client verbinden“. Wähle:
   - „Ich bin Mitglied“: Anmeldung im Portal mit Code per E-Mail.
   - „Ich arbeite in der Vereinsverwaltung“: normale Anmeldung mit zweitem Faktor.
3. Du siehst die Seite „… verbinden?“. Der Name dort stammt vom KI-Programm selbst und ist nicht geprüft. Prüf deshalb die Adresse, zu der es danach zurückgeht.
4. Wähle bei „Was darf er?“:
   - „Nur lesen“: Die KI sieht, was Du siehst.
   - „Lesen und ändern“: Die KI darf auch ändern, was Du ändern darfst. Diese Wahl fehlt, wenn das KI-Programm nur Lesen angefragt hat.
5. Wähle bei „Gültig für“ 30 oder 90 Tage.
6. Klick „Erlauben“. In der Vereinsverwaltung fragt OpenVerein jetzt nach Deinem Code aus der Authenticator-App.

Nach Ablauf meldest Du Dich im KI-Programm neu an. Ein Token landet dabei in keiner Datei auf Deinem Rechner.

### Was die KI kann und was nicht

Die KI kann alles, was die API für Deine Rolle anbietet: Mitglieder suchen, Rechnungen lesen, Termine ansehen, Daten ändern (bei „Lesen und ändern“). Als Mitglied hat sie nur die Funktionen des Portals: Deine Rechnungen, Dokumente, Zuwendungsbestätigungen, Umfragen und Auslagen.

Nicht möglich, auch nicht mit „Lesen und ändern“:

- Aktionen, die einen frischen zweiten Faktor brauchen, zum Beispiel der Gesamtexport.
- Die SEPA-Datei für die Bank herunterladen.
- API-Schlüssel, Agenten-Tokens, Zugänge, Rollen und den zweiten Faktor verwalten.
- Dateien hochladen (Belege, Dokumente, Fotos). Das geht im Browser oder mit der Kommandozeile `ov`.
- PDFs über 5 MB und Antworten über 1 MB abrufen. Die KI muss dann filtern oder seitenweise lesen.

In diesen Fällen meldet die KI einen Fehler wie „Das geht nur angemeldet im Browser“. Mach es dann selbst in OpenVerein.

Weitere Schutzregeln:

- Ändert jemand einen Datensatz, während die KI ihn bearbeitet, lehnt OpenVerein die Änderung der KI ab. Die KI muss neu lesen.
- Bei Geld-Aktionen schickt die KI einen eigenen Schlüssel mit. Wiederholt sie einen Aufruf, wird nichts doppelt gebucht.
- Ein Token darf höchstens 120 Aufrufe pro Minute und 2000 pro Stunde machen.
- Verliert Deine Rolle ein Recht, verliert es auch die KI sofort.

Prüf trotzdem jede Änderung, bevor Du zustimmst. Die KI kann sich irren.

### Aufrufe ansehen und Zugriff widerrufen

- Vereinsverwaltung: „Einstellungen → Agenten“
- Mitglied: „Portal → Agenten“

Unter „Verbundene Agenten“ siehst Du jede Verbindung mit:

- dem Recht („Nur lesen“ oder „Lesen und ändern“) und „verbunden per OAuth“,
- dem Ablaufdatum und der letzten Nutzung,
- der Zahl der Aufrufe in 24 Stunden und den letzten Aufrufen mit Ergebnis.

Klick „Widerrufen“, und die KI hat sofort keinen Zugriff mehr. Das Protokoll zeigt nur, welche Funktion aufgerufen wurde, nicht welche Daten. Es wird nach 90 Tagen gelöscht. Änderungen stehen zusätzlich im Änderungsprotokoll des Vereins, mit dem Zusatz „(Agent: …)“ hinter Deinem Namen.

## Weg C: API, Kommandozeile und Webhooks

Dieser Weg ist für Leute, die Skripte schreiben oder andere Werkzeuge anbinden. Die Oberfläche von OpenVerein nutzt dieselbe API. Alles, was Du klicken kannst, geht also auch per Skript.

### Die API-Beschreibung

Alle Funktionen stehen unter `https://<Adresse Deines Vereins>/api/docs`. Die Seite ist ohne Anmeldung lesbar. Die maschinenlesbare Fassung (OpenAPI) liegt unter `/api/v1/openapi.json`. Jede Funktion hat einen festen Namen (`operationId`), zum Beispiel `getMembers`.

### Welches Token?

| Token | Wo erstellen | Handelt als | Gedacht für |
|---|---|---|---|
| Agenten-Token (`ov_pat_…`) | „Einstellungen → Agenten“ | Du, mit Deinen Rechten oder weniger | Eigene Skripte, die Kommandozeile `ov`, KI-Programme ohne OAuth |
| Agenten-Token für Mitglieder (`ov_mpt_…`) | „Portal → Agenten“ | Du im Mitgliederportal | Eigene Skripte für Deine Portaldaten |
| API-Schlüssel (`ov_…`) | „Einstellungen → API-Schlüssel“ | Eine Rolle, nicht eine Person | Vereinswebsite, dauerhafte Anbindungen |

Ein Agenten-Token erstellen:

1. Öffne „Einstellungen → Agenten“ (oder „Portal → Agenten“).
2. Gib bei „Für welchen Agenten?“ einen Namen ein, zum Beispiel „Skript Beitragsliste“.
3. Wähle bei „Was darf er?“ „Nur lesen“ oder „Lesen und ändern“.
4. Optional in der Verwaltung: Hake „Nur bestimmte Bereiche“ an und wähle die Bereiche.
5. Wähle bei „Gültig für“ 30 Tage, 90 Tage oder 1 Jahr.
6. Klick „Token erstellen“. In der Verwaltung fragt OpenVerein nach Deinem Code aus der Authenticator-App.
7. Kopiere das Token. Es wird nur jetzt angezeigt.

Einen API-Schlüssel erstellen nur Personen mit Schreibrecht für API und Einstellungen. Du wählst „Wofür?“, die „Rolle“ und „Gültig für“ und klickst „Schlüssel erstellen“.

### Die Kommandozeile `ov`

`ov` ist eine einzelne Datei ohne Abhängigkeiten. Du brauchst Node.js 20 oder neuer. Sie ruft jede Funktion der API über ihren Namen auf.

1. Lade sie von Deiner Instanz:

   ```sh
   curl -fsSLO https://verein.example.org/ov.mjs
   ```

2. Gib das Token verdeckt ein, damit es nicht im Verlauf landet:

   ```sh
   read -rsp 'Token: ' OV_TOKEN && export OV_TOKEN OV_URL=https://verein.example.org
   ```

3. Prüf, wer Du bist:

   ```sh
   node ov.mjs getAuthMe      # Verwaltung
   node ov.mjs getPortalMe    # Mitglied
   ```

Weitere Beispiele:

```sh
node ov.mjs suche rechnung                              # Funktionen finden
node ov.mjs getMembers --status active --limit 10       # Mitglieder lesen
node ov.mjs getPortalInvoicesIdPdf <id> --ausgabe rechnung.pdf
node ov.mjs postFiles --datei satzung.pdf --dateiname Satzung.pdf
node ov.mjs postInvoices --json @rechnung.json --idempotency-key rechnung-2026-17
```

Bei Geld-Aktionen gib `--idempotency-key` mit. Wiederholst Du den Aufruf mit demselben Schlüssel, bucht OpenVerein nichts doppelt. `ov` schickt das Token nur an eine HTTPS-Adresse (oder an `localhost`).

### Webhooks

Ein Webhook meldet Änderungen an eine Adresse Deiner Website oder eines Werkzeugs, zum Beispiel wenn ein Mitglied angelegt wird.

Einrichten (nur mit Schreibrecht für API und Einstellungen):

1. Öffne „Einstellungen → Webhooks“.
2. Gib bei „Adresse (https)“ die Empfangsadresse ein. Sie muss öffentlich erreichbar sein; Adressen im eigenen Netz lehnt OpenVerein ab.
3. Wähle die „Themen“: Mitglieder, Personen, Gruppen, Haushalte, Online-Anträge, Termine, Rechnungen, Spenden, Versammlungen.
4. Klick „Webhook anlegen“.
5. Kopiere das Geheimnis zum Prüfen der Signatur. Es ist nur jetzt sichtbar.
6. Klick „Test senden“ und prüf unter „Zustellungen“, ob die Nachricht ankam.

Die Nachricht enthält nur Art und Kennung, keine Personendaten:

```json
{ "id": "…", "event": "member.created", "entityType": "member", "entityId": "…", "occurredAt": "2026-12-09T10:00:00.000Z" }
```

Die Details holt der Empfänger mit einem API-Schlüssel.

Mit jeder Nachricht kommen diese Kopfzeilen: `X-OpenVerein-Event`, `X-OpenVerein-Delivery`, `X-OpenVerein-Timestamp` (Unix-Sekunden) und `X-OpenVerein-Signature`.

So prüfst Du die Signatur:

1. Nimm den Zeitstempel und den unveränderten Text der Nachricht.
2. Bilde HMAC-SHA256 mit dem Geheimnis über `<Zeitstempel>.<Text>`.
3. Vergleiche `sha256=<Ergebnis als Hex>` mit `X-OpenVerein-Signature`.
4. Verwirf Nachrichten mit altem Zeitstempel.

Beispiel in Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';
const expected = 'sha256=' + createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
const ok = expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
```

Antwortet der Empfänger nicht mit 2xx, versucht OpenVerein es erneut: nach 1, 5, 30, 120 und 720 Minuten, insgesamt sechs Versuche. Danach steht die Zustellung auf „fehlgeschlagen“.

## Datenschutz: Was die KI zu sehen bekommt

Bei Weg A sieht die KI nur diese Anleitung.

Bei Weg B liest die KI echte Vereinsdaten. Alles, was sie liest, geht an den KI-Anbieter (zum Beispiel Anthropic oder OpenAI), weil die KI dort läuft. Das können sein:

- in der Verwaltung: Namen, Adressen, Geburtsdaten, E-Mail, Telefon, Bankverbindungen, Beiträge, Rechnungen und Spenden, soweit Deine Rolle sie sieht. Felder, die Deine Rolle nicht sehen darf, sieht auch die KI nicht.
- im Portal: Deine eigenen Daten und die der Mitglieder, für die Du als Haushalt zahlst.

Empfehlungen:

1. Verbinde zuerst mit „Nur lesen“ und 30 Tagen.
2. Probier es zuerst in der Demo (`https://klub2.ki-klub-werder.de`) aus.
3. Beschränke Agenten-Tokens auf die nötigen Bereiche („Nur bestimmte Bereiche“).
4. Frag gezielt („Wer hat die Rechnung 2026-17 nicht bezahlt?“) statt „Zeig mir alle Mitglieder“. Dann liest die KI weniger Daten.
5. Kläre im Vorstand, ob und mit welchem KI-Anbieter Ihr Mitgliederdaten verarbeiten wollt. Der Verein ist für die Daten verantwortlich. Prüf die Datenschutzbedingungen Deines KI-Tarifs, etwa ob Chats zum Training genutzt werden.
6. Widerrufe Verbindungen, die Du nicht mehr brauchst.

Das Plugin selbst speichert keine Daten und kein Token auf Deinem Rechner. Es kennt nur die Adresse, die Du eingegeben hast.

Einen Schalter, mit dem der Vorstand KI-Zugriffe für den ganzen Verein abschaltet, gibt es nicht. Das kann OpenVerein noch nicht.


---

# 7. Begriffe: App, API und MCP

Dieses Kapitel ordnet die Wörter der App den Namen in der API und im MCP-Server zu. Die App spricht Deutsch, die API Englisch. Ein KI-Assistent, der beides kennt, findet so zu jedem Menüpunkt den passenden Aufruf.

Die MCP-Werkzeuge heißen wie die Operationen der API (Kapitel 9). `getMembers` ist also `GET /api/v1/members`.

## 7.1 Bereiche

| In der App | In der API (`/api/v1/…`) | Was es ist |
|---|---|---|
| Mitglied | `members` | Eine Person mit Mitgliedschaft, auch Antrag oder Ehemalige |
| Gruppe, Abteilung | `groups`, `group-memberships` | Gruppe mit Mitgliedern ab einem Datum |
| Haushalt | `households` | Mitglieder mit einer zahlenden Person und Familienrabatt |
| Eigene Felder | `custom-fields` | Zusätzliche Felder am Mitglied |
| Aufnahmeformular, Aufnahmeantrag | `application-forms`, `applications` | Online-Antrag und was daraus eingeht |
| Änderungswunsch, Kündigung aus dem Portal | `change-requests` | Was Mitglieder im Portal einreichen |
| Beitrag, Beitragsart | `fee-plans` | Ein Beitrag mit Preisverlauf |
| Beitrag zuordnen | `fee-assignments` | Ein Beitrag an einem Mitglied, ab einem Datum |
| Pause, Ermäßigung | `fee-adjustments` | Zeitraum ohne oder mit weniger Beitrag |
| Beitragslauf | `fee-runs`, `fee-schedule` | Erzeugt die Beitragsrechnungen für einen Zeitraum |
| Rechnung | `invoices` | Beitrags- oder Einzelrechnung |
| Angebot | `offers` | Angebot, das zur Rechnung werden kann |
| Artikel | `articles` | Vorlage für Rechnungspositionen |
| Zahlung zuordnen, Ausbuchen | `allocations` | Verbindung zwischen Zahlung und Rechnung |
| Mahnung, Mahnstufe | `dunning` | Rechnungen, die die nächste Stufe erreicht haben |
| SEPA-Mandat | `mandates` | Erlaubnis zur Lastschrift |
| Lastschrift-Einzug | `collection-runs` | SEPA-Datei für die Bank |
| Vorabankündigung | `prenotifications` | Ankündigung vor dem Einzug |
| Bankkonto | `bank-accounts` | Konto des Vereins mit Saldo |
| Kontoauszug einlesen | `bank-imports` | Eine eingelesene CAMT.053- oder CSV-Datei |
| Kontobewegung | `bank-transactions` | Eine Zeile vom Kontoauszug |
| Buchungsregel | `bank-rules` | Regel, die Kontobewegungen von selbst bucht |
| Kontenplan, Konto | `ledger/accounts` | Konten der Buchhaltung (keine SKR-Nummern) |
| Buchen | `ledger/bookings` | Einnahme, Ausgabe oder Umbuchung anlegen |
| Journal, Buchung | `ledger/entries` | Gebuchte Einträge; Storno ist eine Gegenbuchung |
| Kassenbuch | `ledger/cash-book` | Barkasse |
| Haushaltsplan | `ledger/budget` | Geplante Einnahmen und Ausgaben |
| Beleg | `receipts` | Belegdatei, 8 Jahre aufbewahrt |
| Auslage | `expense-claims` | Erstattungsantrag eines Mitglieds |
| Pauschale | `allowances` | Übungsleiter- und Ehrenamtspauschale |
| Spende, Zuwendungsbestätigung | `donations`, `donation-receipts` | Spenden und ihre Bestätigungen |
| Kalender, Termin | `calendars`, `events` | Termine, auch als ICS-Abo (`ics`) |
| E-Mail, Rundschreiben | `messages`, `mail-templates`, `deliveries` | Versand, Vorlagen, Zustellung |
| Umfrage | `polls` | Umfrage mit Ergebnis |
| Dokumente, Ordner | `files`, `folders` | Dateiablage |
| Inventar | `inventory` | Gegenstände und Ausleihen |
| Versammlung | `assemblies` | Mitgliederversammlung mit Tagesordnung |
| Führungszeugnisse | `police-checks` | Erweiterte Führungszeugnisse nach § 72a SGB VIII |
| Datenschutz, Einwilligung | `persons`, `consents`, `privacy` | Einwilligungen, Löschfristen, Anonymisierung |
| Aufgaben | `tasks` | Aufgaben im Verein |
| Hintergrundaufgabe | `jobs` | Lange Vorgänge, etwa Sammelaktionen über 100 Mitglieder |
| Gesamtexport | `exports` | Alle Daten und Dateien als ZIP |
| Zugang | `users` | Anmeldung für die Verwaltung |
| Rolle | `roles` | Rechte je Bereich: „Kein Zugriff“, „Lesen“, „Schreiben“ |
| Protokoll | `audit-events` | Wer hat wann was geändert |
| Webhook | `webhooks` | Meldet Änderungen an eine fremde Adresse |
| Mitgliederportal | `portal/…` | Alles, was ein Mitglied selbst sieht und tut |

## 7.2 Status eines Mitglieds

| In der App | In der API (`status`) |
|---|---|
| „Antrag“ | `applicant` |
| „Künftig“ | `future` |
| „Aktiv“ | `active` |
| „Gekündigt“ | `resigned` |
| „Ehemalig“ | `former` |
| „Abgelehnt“ | `rejected` |

## 7.3 Sphären

| In der App | In der API (`sphere`) |
|---|---|
| „Ideeller Bereich“ | `ideell` |
| „Vermögensverwaltung“ | `vermoegen` |
| „Zweckbetrieb“ | `zweck` |
| „Wirtschaftlicher Geschäftsbetrieb“ | `wirtschaft` |

## 7.4 Rechte in Rollen und Tokens

Die Rechte einer Rolle gelten je Bereich. Die Bereiche heißen in der API: `members` (Mitglieder), `groups` (Gruppen), `fees` (Beiträge), `invoices` (Rechnungen), `sepa` (SEPA), `banking` (Bank), `ledger` (Buchhaltung), `donations` (Spenden), `communication` (Kommunikation), `documents` (Dokumente), `events` (Termine), `settings` (Einstellungen), `audit` (Protokoll), `imports` (Import und Export), `api` (API), `proofs` (Führungszeugnisse).

| Token | Beginnt mit | Handelt als |
|---|---|---|
| Agenten-Token | `ov_pat_` | Die Person, die es erstellt hat, mit ihren Rechten oder weniger |
| Agenten-Token für Mitglieder | `ov_mpt_` | Das Mitglied im Portal |
| API-Schlüssel | `ov_` | Eine Rolle, nicht eine Person |

„Nur lesen“ heißt in der API `read`, „Lesen und ändern“ heißt `write`.

## 7.5 Regeln der API

- Beträge sind ganze Cent: 12,50 € ist `1250`.
- Daten sind `JJJJ-MM-TT`, zum Beispiel `2026-12-31`.
- Ändern (`PATCH`) braucht den Header `If-Match` mit der Version aus der letzten Antwort.
- Aktionen mit Geld (Rechnungen, Zahlungen, Beitragsläufe, Einzüge, Buchungen, Spenden, Zuwendungsbestätigungen, DATEV-Exporte) brauchen den Header `Idempotency-Key`. Derselbe Schlüssel liefert 24 Stunden lang die erste Antwort, statt doppelt zu buchen.
- Fehler kommen im Format RFC 9457 mit `title` und `detail` auf Deutsch. Kapitel 8 nennt die häufigen.

## 7.6 Was OpenVerein nicht macht

- OpenVerein verbindet sich nicht mit der Bank. Kontoauszüge liest Du als Datei ein, SEPA-Dateien lädst Du selbst im Online-Banking hoch.
- OpenVerein zieht kein Geld ein und überweist nichts. Die Bank führt nur aus, was Du hochlädst.
- OpenVerein meldet nichts an das Finanzamt. Für die Steuerberatung gibt es den DATEV-Export (Kapitel 5).
- Ein KI-Assistent über MCP kann nie mehr als die Person, der das Token gehört. Geld-Aktionen mit zweitem Faktor gehen nur im Browser.
- Was im Einzelnen fehlt, steht in den Kapiteln 1 bis 6 als „Das kann OpenVerein noch nicht.“


---

# 8. Grenzen und Fehlermeldungen

Dieses Kapitel nennt jede feste Grenze von OpenVerein, die Meldung, die dann kommt, und was Du tun kannst. Die Meldungen stehen hier wörtlich, damit Du und ein KI-Assistent sie wiederfindet.

Über die API kommt jede Meldung im Format RFC 9457: `title` ist die erste Zeile, `detail` der Hinweis darunter.

## 8.1 Zu viele Anfragen

| Grenze | Meldung | Was tun |
|---|---|---|
| 600 Anfragen pro Minute und Adresse (Betrieb: `RATE_LIMIT_PER_MINUTE`, mindestens 60) | „Zu viele Anfragen.“ „Bitte warte noch … und versuch es dann noch einmal.“ | Warten. Die Antwort nennt die Zeit, der Header `retry-after` die Sekunden. Ein ganzes Büro hinter einer Adresse teilt sich die Grenze. |
| Agenten-Token: 120 Aufrufe pro Minute und 2000 pro Stunde | „Zu viele Anfragen mit diesem Token.“ „Wieder möglich in … Sekunden.“ | Warten, so lange `retry-after` sagt. Skripte sollten Aufrufe bündeln, zum Beispiel mit Sammelaktionen. |
| Anmeldung: 10 Versuche pro Minute | „Zu viele Anfragen.“ | Eine Minute warten. |
| Anmeldung: nach 5 falschen Passwörtern | Das Konto ist gesperrt, zuerst 1 Minute, mit jedem weiteren Fehlversuch doppelt so lange, höchstens 60 Minuten. | Warten. |
| Mitgliederportal: 10 falsche Codes pro Tag und E-Mail-Adresse | „Zu viele falsche Codes für diese Adresse.“ „Versuch es morgen wieder oder bitte den Verein um einen Code.“ | Am nächsten Tag neu versuchen oder den Verein fragen. |
| Aufnahmeformular: 60 Anträge pro Stunde | „Gerade gehen sehr viele Anträge ein.“ „Versuch es in einer Stunde noch einmal.“ | Eine Stunde warten. |
| Logo, Unterschrift, Profilfoto: 20 Uploads in 10 Minuten | „Zu viele Anfragen.“ | 10 Minuten warten. |

## 8.2 Dateien und Importe

| Grenze | Meldung | Was tun |
|---|---|---|
| Dokumente und Belege: höchstens 20 MB je Datei | „Die Datei ist zu groß.“ (413) | Datei verkleinern, etwa als PDF mit geringerer Auflösung. |
| Auslage im Portal: höchstens 10 MB, nur PDF, JPG, PNG | Zu groß: „Die Datei ist zu groß.“ (413). Falsche Art: „Bitte ein PDF oder ein Foto (JPG, PNG) hochladen.“ | Foto verkleinern oder als PDF speichern. |
| Profilfoto: höchstens 2 MB, JPG, PNG oder WebP | Zu groß: „Die Datei ist zu groß.“ (413). Falsche Art: „Bitte ein Foto als JPG, PNG oder WebP hochladen.“ | Bild verkleinern oder neu speichern. |
| Logo: höchstens 2 MB, PNG, JPG oder WebP | Zu groß: „Das Logo ist größer als 2 MB.“ (über die API: „Die Datei ist zu groß.“ (413)). Falsche Art: „Bitte das Logo als PNG, JPG oder WebP hochladen.“ | Bild verkleinern oder neu speichern. |
| Unterschrift: PNG oder JPG | „Bitte die Unterschrift als PNG oder JPG hochladen.“ | Als PNG speichern. |
| Kontoauszug (CAMT.053): höchstens 50 MB | „Die Datei ist größer als 50 MB.“ | Auszug für einen kürzeren Zeitraum exportieren. |
| Mitglieder-Import: höchstens 5 MB und 10.000 Zeilen | „Die Datei ist größer als 5 MB.“ oder „Höchstens 10000 Zeilen pro Import.“ | Datei teilen und nacheinander importieren. |
| Kontenplan-Import: höchstens 5 MB und 20.000 Zeilen | „Die Datei ist größer als 5 MB.“ oder „Höchstens 20000 Zeilen pro Import.“ | Datei teilen. |
| DATEV-Import: höchstens 5 MB und 20.000 Buchungen | „Die Datei ist größer als 5 MB.“ oder „Höchstens 20000 Buchungen pro Datei.“ | Buchungsstapel teilen. |
| Kalender-Import (ICS, CSV): höchstens 2 MB Text | Die Datei wird abgelehnt (400). | Datei teilen. |
| Gesamtexport: höchstens 500 MB an hochgeladenen Dateien (Betrieb: `FULL_EXPORT_MAX_MB`) | „Der Export ist für diese Version zu groß (über 500 MB an Dateien).“ | Betreuung der Installation fragen: Sie kann die Grenze erhöhen. |
| Gesamtexport: höchstens 65.535 Einträge im ZIP, alle Dateien und Tabellen zusammen | „Der Export ist für diese Version zu groß (über 65.535 Dateien).“ | Diese Grenze ist fest. Melde Dich bei der Betreuung der Installation. |

## 8.3 Ändern und Wiederholen

| Fall | Meldung | Was tun |
|---|---|---|
| `PATCH` ohne `If-Match` | „Für Änderungen fehlt der Header If-Match.“ (428) | Datensatz lesen und seinen ETag als `If-Match` mitschicken. Die Antwort nennt die aktuelle Version. |
| Jemand hat den Datensatz inzwischen geändert | „Jemand hat das inzwischen geändert.“ „Lade neu und mach Deine Änderung noch einmal.“ (412) | Neu laden, Änderung wiederholen. |
| Schreibende Anfrage ohne JSON | „Schreibende Anfragen brauchen einen JSON-Body (Content-Type: application/json).“ (415) | `Content-Type: application/json` setzen. |
| Sammelaktion für mehr als 100 Mitglieder | Keine Meldung: Die Antwort ist 202 mit einer Hintergrundaufgabe. | Den Stand unter `jobs` abfragen. |

## 8.4 Tokens und MCP

| Fall | Meldung | Was tun |
|---|---|---|
| Token abgelaufen oder widerrufen | „Das Token ist ungültig, abgelaufen oder widerrufen.“ (401) | Neues Token unter „Einstellungen → Agenten“ erstellen. |
| MCP-Token an der normalen API | „Dieses Token gilt nur für den MCP-Zugang (/mcp).“ (401) | Für Skripte ein eigenes Agenten-Token erstellen. |
| Token „Nur lesen“ will ändern | „Dieses Token darf nur lesen.“ (403) | Token mit „Lesen und ändern“ erstellen. |
| Token auf Bereiche beschränkt | „Dieses Token ist auf bestimmte Bereiche beschränkt.“ (403) | Token mit den nötigen Bereichen erstellen. |
| Eine MCP-Anfrage über 64 kB | „Die Anfrage ist zu groß.“ (413) | Große Importe über API oder `ov` schicken. |
| PDF über MCP größer als 5 MB | „Das PDF ist größer als 5 MB. Bitte im Browser oder per API/CLI öffnen.“ | Im Browser öffnen. |
| Mehr als 60 Werkzeuge für ein Token | Keine Meldung: Die KI bekommt drei Werkzeuge, `operationen_suchen`, `operation_beschreiben` und `operation_aufrufen`, statt der ganzen Liste. | Nichts. Wer weniger sehen soll, beschränkt das Token auf Bereiche. |
| Verwaltung ohne zweiten Faktor | „Dafür brauchst Du die Anmeldung mit zweitem Faktor.“ | Zweiten Faktor unter „Einstellungen → Sicherheit“ einrichten. |


---

# 9. Werkzeuge: alle Operationen für API und MCP

Dieses Kapitel listet alle 417 Operationen, die ein KI-Assistent über den MCP-Server aufrufen kann. Jede ist ein Aufruf der API unter `/api/v1` mit denselben Rechten. Es wird mit `npm run docs` aus dem Code erzeugt. Nicht von Hand ändern.

- Ein Token sieht nur die Operationen, die seine Person darf. Ein Mitglieder-Token sieht nur das Mitgliederportal.
- „Ändert“ heißt: Die Operation schreibt Daten. Ein Token mit „Nur lesen“ sieht sie nicht.
- `body` ist der JSON-Body. Bei `PATCH` gehört `ifMatch` dazu, bei Geld-Aktionen `idempotencyKey` (Kapitel 7.5).
- Eingaben und Antworten im Einzelnen stehen in der API-Referenz unter `/api/docs` Deiner Installation.

## 9.1 System (`system`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getSystemVersion` | `GET /system/version` | Installierte Version und letztes Update |  |  |
| `getSystemLatestRelease` | `GET /system/latest-release` | Neueste veröffentlichte Version bei GitHub nachsehen |  |  |
| `getOverview` | `GET /overview` | Kennzahlen für die Startseite (nur mit Leserecht auf Mitglieder) |  |  |
| `getOverviewCounts` | `GET /overview/counts` | Wartende Arbeit für Übersicht und Navigation; null, wo der Zugang das Modul nicht für den ganzen Verein lesen darf |  |  |
| `getExportsFull` | `GET /exports/full` | Gesamtexporte der letzten 7 Tage |  |  |
| `postExportsFull` | `POST /exports/full` | Gesamtexport starten (Hintergrundaufgabe): alle Daten des Vereins als ZIP (JSON-Lines, CSV, Dateien, manifest.json mit SHA-256); danach 7 Tage abrufbar | ja | `body` |
| `postExportsFullIdLink` | `POST /exports/full/{id}/link` | Download-Link für einen Gesamtexport (nach frischem zweiten Faktor, 60 Sekunden gültig) | ja | `id`, `body` |
| `getExportsFullId` | `GET /exports/full/{id}` | Gesamtexport herunterladen, nur über einen frischen Download-Link (jeder Abruf wird protokolliert) |  | `exp`, `sig`, `id` |
| `getJobs` | `GET /jobs` | Eigene Hintergrundaufgaben: laufende und die der letzten 24 Stunden |  |  |
| `getJobsId` | `GET /jobs/{id}` | Eine Hintergrundaufgabe |  | `id` |
| `getReportsDashboardMembership` | `GET /reports/dashboard/membership` | Übersicht: Mitgliederentwicklung, Alters- und Abteilungsstruktur (im Sicht-Scope) |  |  |
| `getReportsDashboardFinance` | `GET /reports/dashboard/finance` | Übersicht: Beitrags-Soll, Beitragspflicht, Außenstände, Zahlart, Spenden, EÜR-Kurzblick (nur mit Beitragsrecht) |  |  |
| `getReportsDashboardTodos` | `GET /reports/dashboard/todos` | Übersicht: Aufgaben-Kacheln (offene Anträge, säumige Beiträge, fehlende Mandate, ohne E-Mail) |  |  |
| `getWebhooks` | `GET /webhooks` | Webhooks mit Zustellstatistik |  |  |
| `postWebhooks` | `POST /webhooks` | Webhook anlegen; das Signatur-Geheimnis wird nur jetzt angezeigt. Nutzlast: id, event, entityType, entityId, occurredAt (Details über die API); Kopfzeilen X-OpenVerein-Signature (sha256=HMAC des Zeitstempels, Punkt und Body), X-OpenVerein-Timestamp | ja | `body` |
| `patchWebhooksId` | `PATCH /webhooks/{id}` | Webhook ein- oder ausschalten, Themen ändern | ja | `id`, `body` |
| `deleteWebhooksId` | `DELETE /webhooks/{id}` | Webhook löschen (mit seinen Zustellungen) | ja | `id` |
| `getWebhooksIdDeliveries` | `GET /webhooks/{id}/deliveries` | Letzte 50 Zustellungen eines Webhooks |  | `id` |
| `postWebhooksIdTest` | `POST /webhooks/{id}/test` | Testereignis „webhook.test“ in die Warteschlange stellen | ja | `id`, `body` |

## 9.2 Anmeldung (`auth`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getAuthMe` | `GET /auth/me` | Das angemeldete Konto mit seinen effektiven Rechten |  |  |
| `getSettingsOidc` | `GET /settings/oidc` | Einstellungen der Anmeldung über das Vereins-Konto (ohne Geheimnis) |  |  |
| `putSettingsOidc` | `PUT /settings/oidc` | Anmeldung über das Vereins-Konto einrichten (Issuer, Client-ID, Client-Secret) | ja | `body` |

## 9.3 Verein (`organization`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getOrganization` | `GET /organization` | Stammdaten des Vereins (ETag für If-Match); braucht settings:read |  |  |
| `patchOrganization` | `PATCH /organization` | Stammdaten des Vereins ändern | ja | `body` |
| `postOrganizationSignature` | `POST /organization/signature` | Unterschrift des Vorstands hinterlegen (PNG oder JPG; erscheint auf Schreiben des Vereins) | ja |  |
| `deleteOrganizationSignature` | `DELETE /organization/signature` | Hinterlegte Unterschrift entfernen | ja |  |
| `getOrganizationSignature` | `GET /organization/signature` | Die hinterlegte Unterschrift als Bild (nur für Angemeldete mit settings:read) |  |  |
| `putOrganizationSignatureSigner` | `PUT /organization/signature/signer` | Name der Person, der die hinterlegte Unterschrift gehört; er steht auf Bestätigungen neben ihr | ja | `body` |
| `putProfileTypes` | `PUT /profile-types` | Profilarten festlegen; eine entfernte Art nimmt ihre Profile aus der Öffentlichkeit | ja | `body` |

## 9.4 Öffentlich (`public`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPublicBranding` | `GET /public/branding` | Name, Portalname, Farben und Logo des Vereins (für die Anmeldeseiten) |  |  |
| `getPublicPortalWebmanifest` | `GET /public/portal.webmanifest` | Manifest des Mitgliederportals (Name und Farbe des Vereins) |  |  |
| `getPublicProfiles` | `GET /public/profiles` | Öffentliche Profile des Vereins (für die Website; nur freigegebene) |  |  |
| `getPublicProfilesIdPhoto` | `GET /public/profiles/{id}/photo` | Foto eines öffentlichen Profils (nur mit Einwilligung „Fotos“) |  | `id` |

## 9.5 Mitglieder (`members`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getMembers` | `GET /members` | Mitglieder suchen und filtern (ehemalige standardmäßig ausgeblendet) |  |  |
| `postMembers` | `POST /members` | Mitglied anlegen (Person und Mitgliedschaft) | ja | `body` |
| `getMembersIds` | `GET /members/ids` | Alle Treffer eines Filters auswählen: IDs (höchstens 5.000) und die ersten fünf Namen zur Bestätigung |  |  |
| `getMembersExportCsv` | `GET /members/export.csv` | Gefilterte Mitgliederliste als CSV (UTF-8, Semikolon). Mit columns nur diese Spalten in dieser Reihenfolge (Name immer); Spalten ohne Recht fehlen |  |  |
| `getMembersExportPdf` | `GET /members/export.pdf` | Gefilterte Mitgliederliste als PDF zum Drucken (gesperrte Felder fehlen) |  |  |
| `getMembersExportVcf` | `GET /members/export.vcf` | Gefilterte Mitglieder als vCard 4.0 (eine Datei, gesperrte Felder fehlen) |  |  |
| `getMembersExitProposal` | `GET /members/exit-proposal` | Austrittsdatum nach der Kündigungsregel des Vereins vorschlagen |  | `noticeDate` |
| `getMembersIdCertificatePdf` | `GET /members/{id}/certificate.pdf` | Mitgliedsbescheinigung als PDF (Stand heute) |  | `id` |
| `getMembersId` | `GET /members/{id}` | Mitglied mit Gruppenverlauf und Zeitleiste (ETag für If-Match) |  | `id` |
| `patchMembersId` | `PATCH /members/{id}` | Stammdaten ändern (der Status ändert sich nur über die Aktionen) | ja | `id`, `body` |
| `getMembersIdTerminationPreview` | `GET /members/{id}/termination-preview` | Vor dem Speichern einer Kündigung: Austrittstermine nach Satzung und Kulanz, Gründe und was am Austrittsdatum endet |  | `noticeDate`, `id` |
| `postMembersIdResign` | `POST /members/{id}/resign` | Kündigung erfassen: Eingang, Austrittsdatum, Grund; beendet die gewählten Gruppen und Beiträge zum Austritt (ohne Auswahl: alle) | ja | `id`, `body` |
| `postMembersIdWithdrawResignation` | `POST /members/{id}/withdraw-resignation` | Kündigung zurücknehmen: Gruppen und Beiträge, die die Kündigung beendet hat, laufen wie vorher weiter | ja | `id`, `body` |
| `postMembersIdAdmit` | `POST /members/{id}/admit` | Antrag annehmen und Eintrittsdatum setzen | ja | `id`, `body` |
| `postMembersIdReject` | `POST /members/{id}/reject` | Antrag ablehnen | ja | `id`, `body` |
| `postMembersBulk` | `POST /members/bulk` | Viele Mitglieder auf einmal ändern: Gruppe hinzufügen oder beenden (members:write), Zahlweise setzen oder Beitrag zuordnen (fees:write). dryRun zeigt die Änderungen je Mitglied, ohne zu speichern. Über 100 Mitglieder als Hintergrundaufgabe, Antwort 202 | ja | `body` |
| `getProfiles` | `GET /profiles` | Profile der Mitglieder: wartende (Standard), öffentliche oder alle |  |  |
| `getMembersIdProfile` | `GET /members/{id}/profile` | Profil eines Mitglieds (wie das Mitglied es zuletzt gespeichert hat) |  | `id` |
| `getMembersIdProfilePhoto` | `GET /members/{id}/profile/photo` | Profilfoto eines Mitglieds (zur Prüfung vor der Freigabe) |  | `id` |
| `postProfilesMemberIdApprove` | `POST /profiles/{memberId}/approve` | Profil freigeben (genau die gelesene Fassung; danach öffentlich, solange nicht verborgen) | ja | `memberId`, `body` |
| `postProfilesMemberIdRevoke` | `POST /profiles/{memberId}/revoke` | Freigabe zurücknehmen (das Profil ist sofort nicht mehr öffentlich) | ja | `memberId`, `body` |
| `getProfileTypes` | `GET /profile-types` | Profilarten des Vereins |  |  |
| `getChangeRequests` | `GET /change-requests` | Änderungswünsche und Kündigungen aus dem Mitgliederportal |  |  |
| `postChangeRequestsIdAccept` | `POST /change-requests/{id}/accept` | Änderung übernehmen (bei Kündigung mit Austrittsdatum, bei IBAN als Mandatsänderung) | ja | `id`, `body` |
| `postChangeRequestsIdDeny` | `POST /change-requests/{id}/deny` | Änderung ablehnen (mit Begründung an das Mitglied) | ja | `id`, `body` |
| `postMembersIdPortalCode` | `POST /members/{id}/portal-code` | Anmeldecode für das Mitgliederportal ausgeben (falls die E-Mail nicht ankommt); einmal sichtbar, 24 Stunden gültig | ja | `id`, `body` |
| `getCustomFields` | `GET /custom-fields` | Eigene Felder (sensible nur für Zugänge für den ganzen Verein) |  |  |
| `postCustomFields` | `POST /custom-fields` | Eigenes Feld anlegen | ja | `body` |
| `patchCustomFieldsId` | `PATCH /custom-fields/{id}` | Eigenes Feld ändern (der Typ ist fest, sobald Werte existieren) | ja | `id`, `body` |
| `deleteCustomFieldsId` | `DELETE /custom-fields/{id}` | Eigenes Feld löschen; mit Werten nur, wenn der Name zur Bestätigung eingegeben wird | ja | `id`, `body` |
| `getHouseholds` | `GET /households` | Haushalte mit zahlender Person, Mitgliedern und Familienrabatt |  |  |
| `postHouseholds` | `POST /households` | Haushalt anlegen (bestimmt, wer die Beiträge zahlt: braucht auch Beitragsrechte) | ja | `body` |
| `patchHouseholdsId` | `PATCH /households/{id}` | Haushalt ändern: Name, zahlende Person, Mitglieder (die zahlende Person geht nur mit Nachfolge) | ja | `id`, `body` |
| `deleteHouseholdsId` | `DELETE /households/{id}` | Haushalt auflösen (die Mitglieder bleiben, werden wieder einzeln abgerechnet) | ja | `id`, `body` |
| `postHouseholdsIdTariffPreview` | `POST /households/{id}/tariff/preview` | Tarifwechsel prüfen und betroffene Hauptbeiträge anzeigen | ja | `id`, `body` |
| `putHouseholdsIdTariff` | `PUT /households/{id}/tariff` | Haushaltstarif ab einem Stichtag zuordnen oder beenden | ja | `id`, `body` |
| `postHouseholdsIdRules` | `POST /households/{id}/rules` | Familienrabatt ab einem Datum festlegen (gilt bis zur nächsten Regel) | ja | `id`, `body` |
| `getHouseholdsSuggestions` | `GET /households/suggestions` | Mögliche Haushalte: Mitglieder, die per Lastschrift von demselben Konto zahlen — als neuer Haushalt oder als Nachtrag zu einem bestehenden |  |  |
| `postHouseholdsSuggestionsDismiss` | `POST /households/suggestions/dismiss` | Vorschlag ablehnen: „kein gemeinsamer Haushalt“ | ja | `body` |
| `getMembersIdPayer` | `GET /members/{id}/payer` | Wer für das Mitglied zahlt (Haushalt oder selbst), mit fester Debitornummer, und für wen diese Person noch zahlt |  | `id` |
| `getMembersIdStatement` | `GET /members/{id}/statement` | Kontoauszug der zahlenden Person: Rechnungen, Gutschriften und Zahlungen mit Saldo (positiv = offen gegenüber dem Verein) |  | `id` |
| `getMembersIdStatementPdf` | `GET /members/{id}/statement.pdf` | Kontoauszug der zahlenden Person als PDF |  | `id` |
| `getMembersDuplicates` | `GET /members/duplicates` | Mögliche Dubletten mit Punktzahl und übereinstimmenden Feldern |  |  |
| `postMembersDuplicatesDismiss` | `POST /members/duplicates/dismiss` | Paar als „keine Dublette“ merken | ja | `body` |
| `postMembersDuplicatesResolve` | `POST /members/duplicates/resolve` | Dublette archivieren (nur ohne Finanzdaten); die Mitgliedschaft endet heute mit dem Grund „Dublette“ | ja | `body` |
| `getMemberViews` | `GET /member-views` | Gespeicherte Ansichten der Mitgliederliste oder Ehrungen (eigene und mit Deiner Rolle geteilte) |  |  |
| `postMemberViews` | `POST /member-views` | Ansicht speichern (privat oder für eine Rolle) | ja | `body` |
| `patchMemberViewsId` | `PATCH /member-views/{id}` | Filter einer eigenen Ansicht aktualisieren | ja | `id`, `body` |
| `deleteMemberViewsId` | `DELETE /member-views/{id}` | Ansicht löschen (eigene, oder geteilte mit Einstellungsrechten) | ja | `id`, `body` |
| `getReportsCensus` | `GET /reports/census` | Bestandserhebung für Landessportbund/DOSB: Mitglieder am 1. Januar nach Altersgruppe und Geschlecht, gesamt und je Abteilung |  | `year` |
| `getReportsCensusCsv` | `GET /reports/census.csv` | Bestandserhebung als CSV (Semikolon, UTF-8) |  | `year` |
| `getReportsCensusBlsvXlsx` | `GET /reports/census/blsv.xlsx` | BLSV-Bestandsmeldung zum 1. Januar als Excel-Datei |  | `year` |
| `getReportsHonours` | `GET /reports/honours` | Ehrungen eines Jahres: Vereinsjubiläen (ab 10 Jahre, alle 5 Jahre) und runde Geburtstage der aktuellen Mitglieder |  | `year` |
| `postMembersIdHonours` | `POST /members/{id}/honours` | Verliehene Ehrung eintragen (z. B. Ehrennadel), mit Datum und Beschluss | ja | `id`, `body` |
| `deleteMembersIdHonoursHonourId` | `DELETE /members/{id}/honours/{honourId}` | Eingetragene Ehrung entfernen (Tippfehler) | ja | `id`, `honourId` |
| `getWorkHoursSettings` | `GET /work-hours/settings` | Regel für Arbeitsstunden eines Jahres (ohne Jahr: das laufende) |  |  |
| `putWorkHoursSettings` | `PUT /work-hours/settings` | Regel für Arbeitsstunden ab einem Jahr festlegen (gilt bis zur nächsten Regel; abgerechnete Jahre behalten ihre Werte) | ja | `body` |
| `getWorkHours` | `GET /work-hours` | Arbeitsstunden eines Jahres je Mitglied: Soll, geleistet, offen, Ersatzgeld |  | `year` |
| `getWorkHoursEntries` | `GET /work-hours/entries` | Geleistete Stunden eines Mitglieds im Jahr |  | `year`, `memberId` |
| `postWorkHoursEntries` | `POST /work-hours/entries` | Geleistete Stunden eintragen (Abteilungsleitungen für ihre Abteilung) | ja | `body` |
| `deleteWorkHoursEntriesId` | `DELETE /work-hours/entries/{id}` | Falsch eingetragene Stunden löschen (vor der Abrechnung des Jahres) | ja | `id` |
| `postWorkHoursSettle` | `POST /work-hours/settle` | Ersatzgeld abrechnen: je Mitglied mit fehlenden Stunden ein Rechnungsentwurf (einmal je Jahr) | ja | `body` |
| `getAssemblies` | `GET /assemblies` | Mitgliederversammlungen |  |  |
| `postAssemblies` | `POST /assemblies` | Versammlung mit Tagesordnung anlegen | ja | `body` |
| `getAssembliesId` | `GET /assemblies/{id}` | Eine Versammlung mit Tagesordnung, Anwesenheit und Ergebnissen |  | `id` |
| `putAssembliesId` | `PUT /assemblies/{id}` | Versammlung und Tagesordnung ändern (nur vor der Einladung) | ja | `id`, `body` |
| `putAssembliesIdItems` | `PUT /assemblies/{id}/items` | Tagesordnung ändern: Punkte hinzufügen, entfernen, umsortieren (bis zum Abschluss; nach der Einladung nur mit confirmAfterInvitation) | ja | `id`, `body` |
| `postAssembliesIdInvite` | `POST /assemblies/{id}/invite` | Einladung mit Tagesordnung per E-Mail an alle aktuellen Mitglieder, bei Vorstandssitzungen an die Gruppe (prüft die Einladungsfrist); wer keine E-Mail hat, wird für den Brief gelistet | ja | `id`, `body` |
| `putAssembliesIdAttendance` | `PUT /assemblies/{id}/attendance` | Anwesende Mitglieder festhalten (ersetzt die Liste) | ja | `id`, `body` |
| `putAssembliesIdItemsItemId` | `PUT /assemblies/{id}/items/{itemId}` | Ergebnis eines Tagesordnungspunktes festhalten (Stimmen und Beschluss) | ja | `id`, `itemId`, `body` |
| `postAssembliesIdClose` | `POST /assemblies/{id}/close` | Versammlung abschließen: Versammlungsleitung und Protokoll; danach unveränderlich | ja | `id`, `body` |
| `getAssembliesIdMinutesPdf` | `GET /assemblies/{id}/minutes.pdf` | Protokoll als PDF (Entwurf, solange die Versammlung nicht abgeschlossen ist) |  | `id` |
| `getMembersIdContacts` | `GET /members/{id}/contacts` | Kontaktverlauf (Anrufe, Treffen, Briefe); private Einträge nur für ihre Verfasser:in |  | `id` |
| `postMembersIdContacts` | `POST /members/{id}/contacts` | Eintrag im Kontaktverlauf | ja | `id`, `body` |
| `deleteMembersIdContactsEntryId` | `DELETE /members/{id}/contacts/{entryId}` | Eigenen Eintrag im Kontaktverlauf löschen | ja | `id`, `entryId` |

## 9.6 Gruppen (`groups`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getGroups` | `GET /groups` | Gruppen und Abteilungen mit aktueller Mitgliederzahl |  |  |
| `postGroups` | `POST /groups` | Gruppe anlegen | ja | `body` |
| `patchGroupsId` | `PATCH /groups/{id}` | Gruppe ändern | ja | `id`, `body` |
| `postGroupsIdArchive` | `POST /groups/{id}/archive` | Gruppe archivieren (Verlauf bleibt erhalten) | ja | `id`, `body` |
| `postGroupsIdUnarchive` | `POST /groups/{id}/unarchive` | Gruppe wiederherstellen | ja | `id`, `body` |
| `getGroupsIdAgeMoves` | `GET /groups/{id}/age-moves` | Anstehende Wechsel nach Alter (Vorschau, mit überfälligen) |  | `id` |
| `getGroupsIdMembers` | `GET /groups/{id}/members` | Mitglieder einer Gruppe an einem Stichtag |  | `id` |
| `postGroupMemberships` | `POST /group-memberships` | Mitglied ab einem Datum in eine Gruppe aufnehmen | ja | `body` |
| `patchGroupMembershipsId` | `PATCH /group-memberships/{id}` | Gruppenzugehörigkeit beginnen, beenden oder Zeitraum korrigieren | ja | `id`, `body` |
| `deleteGroupMembershipsId` | `DELETE /group-memberships/{id}` | Falsch erfasste Gruppenzugehörigkeit löschen (wird protokolliert) | ja | `id`, `body` |

## 9.7 Zugänge und Rollen (`access`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getRoles` | `GET /roles` | Rollen (eingebaute und eigene) |  |  |
| `postRoles` | `POST /roles` | Eigene Rolle anlegen (z. B. als Kopie einer eingebauten) | ja | `body` |
| `patchRolesId` | `PATCH /roles/{id}` | Eigene Rolle ändern (eingebaute Rollen sind unveränderlich) | ja | `id`, `body` |
| `deleteRolesId` | `DELETE /roles/{id}` | Eigene Rolle löschen, wenn sie niemandem zugewiesen ist | ja | `id`, `body` |
| `getUsers` | `GET /users` | Zugänge zur Verwaltung |  |  |
| `postUsers` | `POST /users` | Zugang anlegen und Einladungslink erzeugen (Link wird nur einmal angezeigt) | ja | `body` |
| `postUsersIdInvite` | `POST /users/{id}/invite` | Neuen Einladungslink erzeugen (der alte wird ungültig) | ja | `id`, `body` |
| `postUsersIdTotpReset` | `POST /users/{id}/totp/reset` | Zweiten Faktor eines Zugangs zurücksetzen, TOTP wie Passkeys (Handy verloren); die Person richtet ihn neu ein | ja | `id`, `body` |
| `patchUsersId` | `PATCH /users/{id}` | Zugang ändern: Name, sperren/entsperren, Rollen | ja | `id`, `body` |
| `getUsersIdPermissions` | `GET /users/{id}/permissions` | Effektive Rechte eines Zugangs prüfen |  | `id` |
| `getApiTokens` | `GET /api-tokens` | API-Schlüssel |  |  |
| `postApiTokens` | `POST /api-tokens` | API-Schlüssel mit einer Rolle erstellen (wird nur einmal angezeigt) | ja | `body` |
| `postApiTokensIdRevoke` | `POST /api-tokens/{id}/revoke` | API-Schlüssel widerrufen | ja | `id`, `body` |
| `getAuditEvents` | `GET /audit-events` | Änderungsprotokoll (neueste zuerst) |  |  |

## 9.8 Beiträge (`fees`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getFeePlans` | `GET /fee-plans` | Beiträge mit Preisverlauf |  |  |
| `postFeePlans` | `POST /fee-plans` | Beitrag mit erstem Preis anlegen | ja | `body` |
| `patchFeePlansId` | `PATCH /fee-plans/{id}` | Name, Positionstext oder Erlöskonto, Sphäre und Kostenstelle ändern (gilt für künftig ausgestellte Rechnungen) | ja | `id`, `body` |
| `deleteFeePlansId` | `DELETE /fee-plans/{id}` | Beitrag löschen, solange nicht abgerechnet (löscht auch seine Zuordnungen) | ja | `id`, `body` |
| `postFeePlansIdVersions` | `POST /fee-plans/{id}/versions` | Neuen Preis ab einem Datum festlegen (bereits abgerechnete Zeiträume bleiben unverändert) | ja | `id`, `body` |
| `patchFeePlansIdVersionsVersionId` | `PATCH /fee-plans/{id}/versions/{versionId}` | Preisfassung korrigieren, solange die Beitragsart nicht abgerechnet ist | ja | `id`, `versionId`, `body` |
| `deleteFeePlansIdVersionsVersionId` | `DELETE /fee-plans/{id}/versions/{versionId}` | Preisfassung löschen, solange die Beitragsart nicht abgerechnet ist (nicht die letzte) | ja | `id`, `versionId`, `body` |
| `postFeePlansIdRetire` | `POST /fee-plans/{id}/retire` | Beitrag stilllegen (nicht löschbar, sobald abgerechnet) | ja | `id`, `body` |
| `getMembersIdFees` | `GET /members/{id}/fees` | Beiträge und Zahlungsart eines Mitglieds |  | `id` |
| `patchMembersIdPaymentMethod` | `PATCH /members/{id}/payment-method` | Zahlungsart eines Mitglieds festlegen | ja | `id`, `body` |
| `postMembersIdFeeAssignments` | `POST /members/{id}/fee-assignments` | Beitrag zuordnen (genau ein Hauptbeitrag zu jedem Zeitpunkt) | ja | `id`, `body` |
| `patchFeeAssignmentsId` | `PATCH /fee-assignments/{id}` | Beitragszuordnung ändern: Ende immer; Beginn, Startzeitraum und individueller Betrag, solange nicht abgerechnet | ja | `id`, `body` |
| `deleteFeeAssignmentsId` | `DELETE /fee-assignments/{id}` | Beitragszuordnung löschen, solange sie nicht abgerechnet ist | ja | `id`, `body` |
| `postFeeAssignmentsIdAdjustments` | `POST /fee-assignments/{id}/adjustments` | Beitrag pausieren oder befristet ermäßigen (um einen Betrag je Zeitraum oder um Prozent); nur für noch nicht abgerechnete Tage | ja | `id`, `body` |
| `deleteFeeAdjustmentsId` | `DELETE /fee-adjustments/{id}` | Pause oder Ermäßigung entfernen (nur solange nichts aus ihrem Zeitraum abgerechnet ist) | ja | `id`, `body` |
| `getMembersIdFeeCalculator` | `GET /members/{id}/fee-calculator` | Was zahlt das Mitglied bis zu einem Datum, und warum? (bucht nichts) |  | `until`, `id` |
| `getFeeRuns` | `GET /fee-runs` | Beitragsläufe |  |  |
| `postFeeRuns` | `POST /fee-runs` | Vorschau eines Beitragslaufs erstellen (stellt noch nichts aus) | ja | `body` |
| `getFeeSchedule` | `GET /fee-schedule` | Automatische Vorschau des Beitragslaufs (Tag im Monat, Vorlauf) |  |  |
| `putFeeSchedule` | `PUT /fee-schedule` | Automatische Vorschau einrichten oder abschalten (läuft mit den Rechten der Person, die sie einrichtet) | ja | `body` |
| `getFeeRunsId` | `GET /fee-runs/{id}` | Beitragslauf mit Vorschau |  | `id` |
| `postFeeRunsIdDiscounts` | `POST /fee-runs/{id}/discounts` | Haushaltsrabatte nach Abwahl neu berechnen | ja | `id`, `body` |
| `postFeeRunsIdPost` | `POST /fee-runs/{id}/post` | Forderungen und gewählte Dokumente aus der Vorschau erstellen (Status posted). Scheitert, wenn sich Daten seit der Vorschau geändert haben. | ja | `id`, `body` |
| `postFeeRunsIdCancel` | `POST /fee-runs/{id}/cancel` | Vorschau verwerfen oder ausgestellten Lauf mit Stornorechnungen aufheben (nur solange kein Geld eingegangen ist) | ja | `id`, `body` |

## 9.9 Rechnungen (`invoices`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getInvoices` | `GET /invoices` | Rechnungen suchen und filtern |  |  |
| `postInvoices` | `POST /invoices` | Rechnungsentwurf anlegen | ja | `body` |
| `getInvoicesId` | `GET /invoices/{id}` | Rechnung mit Positionen, Zahlungen und Mahnungen (ETag für If-Match bei Entwürfen) |  | `id` |
| `patchInvoicesId` | `PATCH /invoices/{id}` | Entwurf ändern (ausgestellte Rechnungen sind unveränderlich) | ja | `id`, `body` |
| `deleteInvoicesId` | `DELETE /invoices/{id}` | Entwurf löschen | ja | `id`, `body` |
| `getInvoicesIdPdf` | `GET /invoices/{id}/pdf` | PDF der ausgestellten Rechnung (immer dieselben Bytes) |  | `id` |
| `postInvoicesDunningLettersPdf` | `POST /invoices/dunning-letters.pdf` | Mahnschreiben zum Drucken: offene Rechnungen mit ihrer letzten Mahnstufe als ein PDF (nach Postleitzahl, Duplex) | ja | `body` |
| `postInvoicesLettersPdf` | `POST /invoices/letters.pdf` | Briefe drucken: ausgestellte Rechnungen als ein PDF, nach Postleitzahl sortiert und für Duplexdruck auf gerade Seitenzahlen aufgefüllt | ja | `body` |
| `getInvoicesIdXrechnungXml` | `GET /invoices/{id}/xrechnung.xml` | E-Rechnung (XRechnung, CII) der ausgestellten Rechnung, unverändert wie bei der Ausstellung erzeugt |  | `id` |
| `postInvoicesIdIssue` | `POST /invoices/{id}/issue` | Entwurf ausstellen: fortlaufende Nummer, danach unveränderlich | ja | `id`, `body` |
| `postInvoicesIdCancel` | `POST /invoices/{id}/cancel` | Rechnung mit Stornorechnung aufheben | ja | `id`, `body` |
| `postInvoicesIdPayments` | `POST /invoices/{id}/payments` | Zahlungseingang von Hand erfassen (bar, Überweisung) | ja | `id`, `body` |
| `postAllocationsIdReverse` | `POST /allocations/{id}/reverse` | Zahlung oder Ausbuchung zurücknehmen | ja | `id`, `body` |
| `postInvoicesIdWriteOff` | `POST /invoices/{id}/write-off` | Offenen Betrag als uneinbringlich ausbuchen | ja | `id`, `body` |
| `getDunningProposal` | `GET /dunning/proposal` | Rechnungen, die die nächste Mahnstufe erreicht haben |  |  |
| `postInvoicesIdDunning` | `POST /invoices/{id}/dunning` | Mahnstufe anwenden (Mahngebühr als eigene Rechnung). Versand ist ein eigener Schritt. | ja | `id`, `body` |
| `postInvoicesIdDunningHold` | `POST /invoices/{id}/dunning-hold` | Mahnungen bis zu einem Datum aussetzen (z. B. Ratenzahlung) | ja | `id`, `body` |
| `getArticles` | `GET /articles` | Artikel für Rechnungspositionen (ohne archivierte, außer auf Wunsch) |  |  |
| `postArticles` | `POST /articles` | Artikel anlegen | ja | `body` |
| `putArticlesId` | `PUT /articles/{id}` | Artikel ändern (bestehende Rechnungen behalten ihre Positionen) | ja | `id`, `body` |
| `getOffers` | `GET /offers` | Angebote, neueste zuerst |  |  |
| `postOffers` | `POST /offers` | Angebot als Entwurf anlegen | ja | `body` |
| `getOffersId` | `GET /offers/{id}` | Angebot mit Positionen |  | `id` |
| `patchOffersId` | `PATCH /offers/{id}` | Entwurf ändern | ja | `id`, `body` |
| `deleteOffersId` | `DELETE /offers/{id}` | Entwurf löschen | ja | `id` |
| `postOffersIdIssue` | `POST /offers/{id}/issue` | Angebot ausstellen: Nummer, Datum, Gültigkeit (Standard 30 Tage); das PDF wird gespeichert | ja | `id`, `body` |
| `getOffersIdPdf` | `GET /offers/{id}/pdf` | Angebot als PDF (gespeichert beim Ausstellen) |  | `id` |
| `postOffersIdAccept` | `POST /offers/{id}/accept` | Als angenommen markieren | ja | `id`, `body` |
| `postOffersIdDecline` | `POST /offers/{id}/decline` | Als abgelehnt markieren | ja | `id`, `body` |
| `postOffersIdConvert` | `POST /offers/{id}/convert` | Aus dem Angebot einen Rechnungsentwurf machen (einmal) | ja | `id`, `body` |
| `getSettingsPaypal` | `GET /settings/paypal` | PayPal-Zugang für Zahlungen im Mitgliederportal (ohne Geheimnis) |  |  |
| `putSettingsPaypal` | `PUT /settings/paypal` | PayPal-Zugang einrichten (Client-ID, Secret, Webhook-ID; Sandbox oder Live) | ja | `body` |

## 9.10 SEPA (`sepa`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getMembersIdMandates` | `GET /members/{id}/mandates` | SEPA-Mandate des Mitglieds (Kontoinhaber:in ist die Person des Mitglieds) |  | `id` |
| `postMembersIdMandates` | `POST /members/{id}/mandates` | SEPA-Mandat erfassen (ersetzt ein aktives Mandat) | ja | `id`, `body` |
| `postMandatesIdRevoke` | `POST /mandates/{id}/revoke` | Mandat widerrufen | ja | `id`, `body` |
| `postMandatesIdActivate` | `POST /mandates/{id}/activate` | Unterschriebenes Mandat liegt vor: aktivieren | ja | `id`, `body` |
| `postMandatesIdAccount` | `POST /mandates/{id}/account` | Neue Bankverbindung zum bestehenden Mandat (gleiche Kontoinhaber:in; Referenz bleibt, keine neue Unterschrift) | ja | `id`, `body` |
| `postMandatesIdLastCollected` | `POST /mandates/{id}/last-collected` | Datum der letzten Lastschrift eines übernommenen Mandats eintragen; ein abgelaufenes Mandat wird wieder aktiv, wenn dieses Datum innerhalb von 36 Monaten liegt | ja | `id`, `body` |
| `getMembersIdMandateFormPdf` | `GET /members/{id}/mandate-form.pdf` | Mandatsformular zum Ausfüllen als PDF (ohne IBAN und Mandatsreferenz) |  | `id` |
| `postMandateFormsLettersPdf` | `POST /mandate-forms/letters.pdf` | Mandatsformulare als ein PDF zum Drucken (nach Postleitzahl, für Duplexdruck) | ja | `body` |
| `postMandateFormsSend` | `POST /mandate-forms/send` | Mandatsformulare per E-Mail verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet | ja | `body` |
| `getMembersIdMandateNoticePdf` | `GET /members/{id}/mandate-notice.pdf` | Mitteilung der Mandatsdaten als PDF-Brief (IBAN verdeckt) |  | `id` |
| `postMandateNoticesLettersPdf` | `POST /mandate-notices/letters.pdf` | Mitteilungen der Mandatsdaten als ein PDF zum Drucken (nach Postleitzahl, für Duplexdruck) | ja | `body` |
| `postMandateNoticesSend` | `POST /mandate-notices/send` | Mandatsdaten per E-Mail mitteilen; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet, wer kein Mandat hat, ausgelassen | ja | `body` |
| `postCollectionRunsConfirmNotice` | `POST /collection-runs/confirm-notice` | Anderweitig versandte SEPA-Ankündigung bestätigen | ja | `body` |
| `getCollectionRunsCandidates` | `GET /collection-runs/candidates` | Offene Posten mit Einzugsbereitschaft |  |  |
| `postPrenotificationsLettersPdf` | `POST /prenotifications/letters.pdf` | Vorabankündigungen für Rechnungen, die vor dem Mandat ausgestellt wurden, als ein PDF zum Drucken (gilt mit dem Druck als angekündigt) | ja | `body` |
| `postPrenotificationsSend` | `POST /prenotifications/send` | Vorabankündigungen für Rechnungen, die vor dem Mandat ausgestellt wurden, per E-Mail (Rechnung im Anhang); einziehbar, sobald die E-Mail versendet ist. Wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet. | ja | `body` |
| `getCollectionRuns` | `GET /collection-runs` | Lastschrifteinzüge und Überweisungsläufe |  |  |
| `postCollectionRuns` | `POST /collection-runs` | Einzug anlegen und SEPA-Datei erzeugen (XSD-geprüft). Jede Rechnung kann nur in einem laufenden Einzug sein. | ja | `body` |
| `getCollectionRunsId` | `GET /collection-runs/{id}` | Einzug mit Dateien und Positionen |  | `id` |
| `postCollectionRunsIdSubmitted` | `POST /collection-runs/{id}/submitted` | Vermerken, dass die Datei bei der Bank eingereicht wurde | ja | `id`, `body` |
| `postCollectionRunsIdRelease` | `POST /collection-runs/{id}/release` | Einzug freigeben: Rechnungen werden wieder einziehbar. Nach dem Download nur mit der Bestätigung, dass die Datei nie eingereicht wurde. | ja | `id`, `body` |

## 9.11 Bank (`banking`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getBankAccounts` | `GET /bank-accounts` | Bankkonten mit Saldo |  |  |
| `postBankAccounts` | `POST /bank-accounts` | Bankkonto anlegen | ja | `body` |
| `patchBankAccountsId` | `PATCH /bank-accounts/{id}` | Bankkonto ändern | ja | `id`, `body` |
| `postBankAccountsIdImports` | `POST /bank-accounts/{id}/imports` | Kontoauszug importieren (CAMT.053 oder CSV); doppelte Buchungen werden erkannt, danach automatischer Abgleich | ja | `id`, `body` |
| `deleteBankImportsId` | `DELETE /bank-imports/{id}` | Import zurückrollen, solange nichts davon zugeordnet ist | ja | `id`, `body` |
| `getBankImports` | `GET /bank-imports` | Importierte Kontoauszüge |  |  |
| `getBankTransactions` | `GET /bank-transactions` | Kontobewegungen; status=unmatched ist der Abgleich-Eingang mit Vorschlägen |  |  |
| `postBankTransactionsIdAllocate` | `POST /bank-transactions/{id}/allocate` | Zahlungseingang Rechnungen zuordnen (Summe muss dem Betrag entsprechen) | ja | `id`, `body` |
| `getBankTransactionsIdReceiptCandidates` | `GET /bank-transactions/{id}/receipt-candidates` | Belege für eine Ausgabe: offene oder schon vom selben Konto bezahlte, nicht zugeordnete; gleicher Betrag zuerst. Suche nach Lieferant, Nummer oder Betrag |  | `id` |
| `postBankTransactionsIdReceipt` | `POST /bank-transactions/{id}/receipt` | Ausgabe einem Beleg zuordnen: ein offener Beleg wird am Buchungstag über das Bankkonto bezahlt und gebucht; ein schon vom selben Konto bezahlter wird nur verknüpft | ja | `id`, `body` |
| `postBankTransactionsBook` | `POST /bank-transactions/book` | Mehrere Kontobewegungen ohne Rechnung auf ein Konto buchen (Sphäre, Kostenstelle, Steuersatz gemeinsam) | ja | `body` |
| `postBankTransactionsIdSplit` | `POST /bank-transactions/{id}/split` | Eine Kontobewegung auf mehrere Rechnungen und/oder Buchhaltungskonten aufteilen (Summe muss dem Betrag auf den Cent entsprechen) | ja | `id`, `body` |
| `postBankTransactionsIdIgnore` | `POST /bank-transactions/{id}/ignore` | Buchung ohne Rechnung abhaken (z. B. Bankgebühr), mit Notiz | ja | `id`, `body` |
| `postBankTransactionsIdUnmatch` | `POST /bank-transactions/{id}/unmatch` | Zuordnung aufheben: Zahlungen werden zurückgenommen, Einzugspositionen wieder offen | ja | `id`, `body` |
| `postBankTransactionsIdReturn` | `POST /bank-transactions/{id}/return` | Rücklastschrift von Hand einer Einzugsposition zuordnen (wenn die Bank keine Referenz liefert) | ja | `id`, `body` |
| `getBankTransactionsIdCollectionFiles` | `GET /bank-transactions/{id}/collection-files` | Einzugsdateien, zu denen eine Sammelgutschrift gehören kann (nicht abgerechnete Lastschriftdateien desselben Kontos), mit Angabe, ob der Betrag passt |  | `id` |
| `postBankTransactionsIdCollection` | `POST /bank-transactions/{id}/collection` | Sammelgutschrift von Hand einer Einzugsdatei zuordnen: begleicht die noch offenen Positionen, wenn der Betrag genau der Summe der ganzen Datei entspricht (zurückgegebene Positionen eingeschlossen) | ja | `id`, `body` |
| `postBankTransactionsMatch` | `POST /bank-transactions/match` | Automatischen Abgleich für alle offenen Buchungen erneut laufen lassen | ja | `body` |
| `getBankRules` | `GET /bank-rules` | Buchungsregeln für Kontobewegungen |  |  |
| `postBankRules` | `POST /bank-rules` | Buchungsregel anlegen (Bedingungen → Konto, Sphäre, Kostenstelle oder zahlende Person) | ja | `body` |
| `putBankRulesId` | `PUT /bank-rules/{id}` | Buchungsregel ändern | ja | `id`, `body` |
| `deleteBankRulesId` | `DELETE /bank-rules/{id}` | Buchungsregel löschen (Buchungen bleiben) | ja | `id`, `body` |
| `postBankRulesPreview` | `POST /bank-rules/preview` | Vorschau: welche offenen Kontobewegungen eine (auch noch nicht gespeicherte) Regel treffen würde | ja | `body` |

## 9.12 Termine (`events`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getCalendars` | `GET /calendars` | Kalender |  |  |
| `postCalendars` | `POST /calendars` | Kalender anlegen | ja | `body` |
| `patchCalendarsId` | `PATCH /calendars/{id}` | Kalender ändern | ja | `id`, `body` |
| `postCalendarsIdFeed` | `POST /calendars/{id}/feed` | ICS-Abo-Link erzeugen; ein neuer Link macht den alten ungültig | ja | `id`, `body` |
| `getPublicCalendarsIdEvents` | `GET /public/calendars/{id}/events` | Öffentlicher Kalender für die Website: Termine der nächsten Wochen (nur wenn der Kalender öffentlich ist) |  | `id` |
| `getEvents` | `GET /events` | Termine in einem Zeitraum (Serien aufgelöst) |  | `from`, `to` |
| `postEvents` | `POST /events` | Termin oder Serie anlegen | ja | `body` |
| `getEventsIdOccurrencesDate` | `GET /events/{id}/occurrences/{date}` | Ein Termin an einem Tag mit Rückmeldungen |  | `id`, `date` |
| `getCalendarsIdAttendanceCsv` | `GET /calendars/{id}/attendance.csv` | Anwesenheitsliste eines Kalenders für einen Zeitraum (Mitglieder × Termine, für Zuschussanträge); CSV mit Semikolon |  | `from`, `to`, `id` |
| `postCalendarsIdImport` | `POST /calendars/{id}/import` | Termine aus einer ICS-Datei (z. B. Google, Outlook, Campai-Kalenderabo) oder einer CSV-Terminliste (z. B. Campai-Export: Titel, Beginn, Ende, Ort, Beschreibung) übernehmen; schon übernommene werden übersprungen | ja | `id`, `body` |
| `patchEventsId` | `PATCH /events/{id}` | Termin ändern: nur diesen, diesen und alle folgenden, oder die ganze Serie | ja | `id`, `body` |
| `deleteEventsId` | `DELETE /events/{id}` | Termin absagen: nur diesen, diesen und alle folgenden, oder die ganze Serie | ja | `id`, `body` |
| `putEventsIdOccurrencesDateParticipantsMemberId` | `PUT /events/{id}/occurrences/{date}/participants/{memberId}` | Rückmeldung oder Anwesenheit eintragen (mit Warteliste und Nachrücken) | ja | `id`, `date`, `memberId`, `body` |
| `getBirthdays` | `GET /birthdays` | Geburtstage im Zeitraum (nur mit Recht auf das Geburtsdatum) |  | `from`, `to` |

## 9.13 Kommunikation (`communication`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `postMessagesRecipients` | `POST /messages/recipients` | Empfänger:innen ermitteln (mit Ausschlüssen und Gründen) | ja | `body` |
| `postMessagesLetterRecipients` | `POST /messages/letter-recipients` | Briefempfänger:innen und Ausschlüsse ermitteln | ja | `body` |
| `postMessagesLettersPdf` | `POST /messages/letters.pdf` | Entwurf als Einzel- oder Serienbrief drucken | ja | `body` |
| `postMessagesPreview` | `POST /messages/preview` | Betreff und Text für ein Mitglied oder einen Kontakt einsetzen | ja | `body` |
| `postMessages` | `POST /messages` | E-Mail an die Empfänger:innen senden (über die Warteschlange) | ja | `body` |
| `getMessages` | `GET /messages` | Versendete E-Mails |  |  |
| `postInvoicesSendMail` | `POST /invoices/send-mail` | Rechnungen per E-Mail mit PDF verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Ausdrucken gelistet | ja | `body` |
| `getMailTemplates` | `GET /mail-templates` | Vorlagen: eigene und System-Texte (Rechnung, Mahnung, Einladung, SEPA-Mandat) |  |  |
| `postMailTemplates` | `POST /mail-templates` | Eigene Vorlage anlegen | ja | `body` |
| `putMailTemplatesId` | `PUT /mail-templates/{id}` | Vorlage oder System-Text ändern | ja | `id`, `body` |
| `deleteMailTemplatesId` | `DELETE /mail-templates/{id}` | Vorlage löschen; bei System-Texten gilt danach wieder der Standardtext | ja | `id` |
| `postDeliveriesIdBounce` | `POST /deliveries/{id}/bounce` | Zustellung von Hand als unzustellbar markieren (sperrt die Adresse) | ja | `id`, `body` |
| `postMailUnblock` | `POST /mail/unblock` | Gesperrte Adresse wieder freigeben (z. B. nachdem das Postfach korrigiert ist); Abmeldungen bleiben bestehen | ja | `body` |
| `getMessagesStatus` | `GET /messages/status` | Ob der Versand gerade pausiert ist (und warum) |  |  |
| `getMessagesId` | `GET /messages/{id}` | Nachricht mit Zustellprotokoll |  | `id` |
| `getMembersIdDeliveries` | `GET /members/{id}/deliveries` | E-Mails an ein Mitglied |  | `id` |
| `postMailTest` | `POST /mail/test` | Test-E-Mail an Dich selbst schicken (prüft die SMTP-Einstellungen, mit SPF- und DMARC-Hinweisen) | ja | `body` |
| `postMailResume` | `POST /mail/resume` | Angehaltenen Versand fortsetzen (nachdem die SMTP-Einstellungen stimmen) | ja | `body` |
| `getPolls` | `GET /polls` | Umfragen mit Ergebnis |  |  |
| `postPolls` | `POST /polls` | Umfrage starten: aktuelle Mitglieder (oder eine Gruppe) antworten im Mitgliederportal, eine Antwort je Mitgliedschaft | ja | `body` |
| `postPollsIdClose` | `POST /polls/{id}/close` | Umfrage vorzeitig beenden | ja | `id`, `body` |

## 9.14 Dokumente (`documents`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getFolders` | `GET /folders` | Ordner, die Du sehen darfst |  |  |
| `postFolders` | `POST /folders` | Ordner anlegen | ja | `body` |
| `patchFoldersId` | `PATCH /folders/{id}` | Ordner umbenennen, verschieben oder Zugriff ändern | ja | `id`, `body` |
| `deleteFoldersId` | `DELETE /folders/{id}` | Leeren Ordner löschen | ja | `id` |
| `getFilesIdContent` | `GET /files/{id}/content` | Datei herunterladen (die gespeicherten Bytes, mit Prüfsummenkontrolle) |  | `id` |
| `patchFilesId` | `PATCH /files/{id}` | Datei umbenennen, verschieben, Aufbewahrung oder Sperre ändern (gilt für alle Fassungen) | ja | `id`, `body` |
| `deleteFilesId` | `DELETE /files/{id}` | Datei mit allen Fassungen löschen (nicht bei Sperre oder laufender Aufbewahrungsfrist) | ja | `id` |
| `getInventory` | `GET /inventory` | Inventar mit offenen Ausleihen |  |  |
| `postInventory` | `POST /inventory` | Gegenstand ins Inventar aufnehmen | ja | `body` |
| `putInventoryId` | `PUT /inventory/{id}` | Gegenstand ändern oder ausmustern | ja | `id`, `body` |
| `postInventoryIdLoans` | `POST /inventory/{id}/loans` | Ausleihen an ein Mitglied | ja | `id`, `body` |
| `postInventoryLoansIdReturn` | `POST /inventory/loans/{id}/return` | Rückgabe festhalten | ja | `id`, `body` |

## 9.15 Mitgliederportal (`portal`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPortalConfig` | `GET /portal/config` | Öffentliche Portal-Einstellungen des Vereins für die Anmeldeseite |  |  |
| `getPortalMe` | `GET /portal/me` | Meine Mitgliedschaften (alle unter meiner E-Mail-Adresse) |  |  |
| `getPortalInvoices` | `GET /portal/invoices` | Meine Rechnungen |  |  |
| `getPortalInvoicesIdPdf` | `GET /portal/invoices/{id}/pdf` | Rechnung als PDF |  | `id` |
| `getPortalMembersIdCertificatePdf` | `GET /portal/members/{id}/certificate.pdf` | Eigene Mitgliedsbescheinigung als PDF |  | `id` |
| `getPortalInvoicesIdQrSvg` | `GET /portal/invoices/{id}/qr.svg` | GiroCode zum Bezahlen per Banking-App (nur offene Rechnungen) |  | `id` |
| `getPortalPolls` | `GET /portal/polls` | Umfragen für meine Mitgliedschaften |  |  |
| `postPortalPollsIdVote` | `POST /portal/polls/{id}/vote` | Antworten (bis zum Ende änderbar) | ja | `id`, `body` |
| `getPortalProfilesMemberId` | `GET /portal/profiles/{memberId}` | Mein Profil (für die Profilseite des Vereins, nach Freigabe durch den Vorstand) |  | `memberId` |
| `putPortalProfilesMemberId` | `PUT /portal/profiles/{memberId}` | Profil speichern (Änderungen am öffentlichen Inhalt braucht der Vorstand neu frei; Verbergen wirkt sofort) | ja | `memberId`, `body` |
| `postPortalExpenses` | `POST /portal/expenses` | Auslage zur Erstattung einreichen | ja | `body` |
| `getPortalExpenses` | `GET /portal/expenses` | Meine eingereichten Auslagen |  |  |
| `getPortalDocuments` | `GET /portal/documents` | Dokumente, die der Verein mit Mitgliedern teilt |  |  |
| `getPortalDocumentsId` | `GET /portal/documents/{id}` | Geteiltes Dokument herunterladen |  | `id` |
| `putPortalDirectoryMemberIdVisibility` | `PUT /portal/directory/{memberId}/visibility` | Eigenen Eintrag im Mitgliederverzeichnis verbergen oder wieder zulassen | ja | `memberId`, `body` |
| `getPortalDirectory` | `GET /portal/directory` | Mitgliederverzeichnis: aktuelle Mitglieder mit dem, was sie für Mitglieder freigeben |  |  |
| `getPortalDonationReceipts` | `GET /portal/donation-receipts` | Meine Zuwendungsbestätigungen |  |  |
| `getPortalDonationReceiptsIdPdf` | `GET /portal/donation-receipts/{id}/pdf` | Zuwendungsbestätigung als PDF |  | `id` |
| `postPortalChangeRequests` | `POST /portal/change-requests` | Eigene Daten ändern: Telefon sofort, alles andere nach Prüfung durch den Verein | ja | `body` |
| `postPortalResignation` | `POST /portal/resignation` | Kündigung einreichen; der Verein bestätigt sie | ja | `body` |
| `getPortalEvents` | `GET /portal/events` | Termine der für mich sichtbaren Kalender in einem Zeitraum |  | `from`, `to` |
| `putPortalEventsIdOccurrencesDateRsvp` | `PUT /portal/events/{id}/occurrences/{date}/rsvp` | Zu- oder absagen (nur kostenlose Termine mit Rückmeldung) | ja | `id`, `date`, `body` |
| `getPortalCalendarFeed` | `GET /portal/calendar-feed` | Ob ein persönlicher Kalender-Abo-Link besteht (der Link selbst wird nur beim Erzeugen gezeigt) |  |  |
| `postPortalCalendarFeed` | `POST /portal/calendar-feed` | Kalender-Abo-Link erzeugen; ein neuer Link macht den alten ungültig | ja | `body` |
| `deletePortalCalendarFeed` | `DELETE /portal/calendar-feed` | Kalender-Abo-Link widerrufen | ja | `body` |

## 9.16 Aufnahme (`applications`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPublicFormsSlug` | `GET /public/forms/{slug}` | Aufnahmeformular (öffentlich) |  | `slug` |
| `postPublicFormsSlugSignature` | `POST /public/forms/{slug}/signature` | Handy-Unterschrift starten | ja | `slug`, `body` |
| `postPublicSignaturePhone` | `POST /public/signature/phone` | Mandat anzeigen oder einmalig unterschreiben | ja | `body` |
| `postPublicSignatureCollect` | `POST /public/signature/collect` | Unterschrift abholen oder Übergabe abbrechen | ja | `body` |
| `postPublicFormsSlugSubmit` | `POST /public/forms/{slug}/submit` | Aufnahmeantrag abschicken (öffentlich; Honeypot, einmaliger Formular-Token mit Mindest-Ausfüllzeit, höchstens 5 je Absender und Stunde) | ja | `slug`, `body` |
| `getApplicationForms` | `GET /application-forms` | Aufnahmeformulare |  |  |
| `postApplicationForms` | `POST /application-forms` | Aufnahmeformular anlegen | ja | `body` |
| `putApplicationFormsId` | `PUT /application-forms/{id}` | Aufnahmeformular ändern (ein neuer Einwilligungstext bekommt eine neue Version) | ja | `id`, `body` |
| `getApplications` | `GET /applications` | Aufnahmeanträge |  |  |
| `postApplicationsIdAccept` | `POST /applications/{id}/accept` | Antrag annehmen: Person, Mitgliedschaft, Gruppen, Beitrag und Mandat in einem Schritt | ja | `id`, `body` |
| `postApplicationsDecide` | `POST /applications/decide` | Anträge ablehnen, als Spam markieren oder aus dem Spam zurückholen (einzeln oder mehrere) | ja | `body` |

## 9.17 Import und Export (`imports`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `postImportsMembersPreview` | `POST /imports/members/preview` | Mitglieder-Import probelaufen lassen (schreibt nichts) | ja | `body` |
| `postImportsMembers` | `POST /imports/members` | Mitglieder importieren, wie im Probelauf gezeigt (Zeilen mit Fehlern werden übersprungen) | ja | `body` |
| `getImports` | `GET /imports` | Bisherige Importe |  |  |
| `postImportsIdRollback` | `POST /imports/{id}/rollback` | Import rückgängig machen (nur solange nichts darauf aufbaut; Änderungen an vorhandenen Mitgliedern und übernommene Debitornummern bleiben) | ja | `id`, `body` |
| `postImportsFeesPreview` | `POST /imports/fees/preview` | Beitragszuordnungen aus der Netxp-Mitgliederliste probelaufen lassen: listet die Beitragsarten der Datei, schreibt nichts | ja | `body` |
| `postImportsFees` | `POST /imports/fees` | Beitragszuordnungen übernehmen, wie im Probelauf gezeigt: am Stichtag laufende Beiträge, abgerechnet erst ab dem Stichtag, ohne Aufnahmegebühr | ja | `body` |
| `postImportsCampaiReport` | `POST /imports/campai/report` | Abnahmebericht: Kontrollsummen aus Campai-Exporten (Mitglieder, Debitoren, Mandate, Abos, offene Posten) neben den Zahlen in OpenVerein (schreibt nichts) | ja | `body` |
| `postImportsMandatesPreview` | `POST /imports/mandates/preview` | Zahler:innen mit Debitornummer und SEPA-Mandaten aus dem bisherigen System probelaufen lassen (schreibt nichts) | ja | `body` |
| `postImportsMandates` | `POST /imports/mandates` | Debitornummern und SEPA-Mandate übernehmen, wie im Probelauf gezeigt: Referenz und Unterschriftsdatum bleiben, genutzte Mandate laufen als Folgelastschrift weiter | ja | `body` |

## 9.18 Buchhaltung (`ledger`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getLedgerAccounts` | `GET /ledger/accounts` | Kontenplan |  |  |
| `postLedgerAccounts` | `POST /ledger/accounts` | Konto anlegen | ja | `body` |
| `patchLedgerAccountsId` | `PATCH /ledger/accounts/{id}` | Konto ändern, ausblenden oder stilllegen (benutzte Konten werden nie gelöscht) | ja | `id`, `body` |
| `getLedgerTaxRates` | `GET /ledger/tax-rates` | Steuersätze (mit Gültigkeit) |  |  |
| `postLedgerTaxRates` | `POST /ledger/tax-rates` | Eigenen Steuersatz anlegen (mit Gültigkeit und Steuerkonten) | ja | `body` |
| `patchLedgerTaxRatesId` | `PATCH /ledger/tax-rates/{id}` | Gültigkeit eines Steuersatzes beenden oder verlängern (der Satz selbst bleibt) | ja | `id`, `body` |
| `getLedgerCostCenters` | `GET /ledger/cost-centers` | Kostenstellen |  |  |
| `postLedgerCostCenters` | `POST /ledger/cost-centers` | Kostenstelle anlegen | ja | `body` |
| `getLedgerSettings` | `GET /ledger/settings` | Buchhaltungs-Einstellungen: Zuordnung der Zahlungen, Sperrdatum, Beginn des Wirtschaftsjahres |  |  |
| `patchLedgerSettings` | `PATCH /ledger/settings` | Einstellungen ändern: auf welche Konten Zahlungen gebucht werden, in welchem Monat das Wirtschaftsjahr beginnt | ja | `body` |
| `postLedgerLock` | `POST /ledger/lock` | Sperrdatum setzen (GoBD): danach keine Buchung und keine Zahlung mit früherem Datum. Zurücksetzen nur mit Bestätigung und Begründung. | ja | `body` |
| `getLedgerEntries` | `GET /ledger/entries` | Journal (Zahlungen werden vorher automatisch gebucht) |  | `from`, `to` |
| `postLedgerBookings` | `POST /ledger/bookings` | Einnahme, Ausgabe oder Umbuchung zwischen eigenen Konten buchen (auch mit mehreren Steuersätzen) | ja | `body` |
| `postLedgerEntriesIdReverse` | `POST /ledger/entries/{id}/reverse` | Buchung stornieren (Gegenbuchung; das Original bleibt unverändert) | ja | `id`, `body` |
| `getLedgerOpeningBalances` | `GET /ledger/opening-balances` | Anfangsbestände je Geldkonto (Kasse, Bank) |  |  |
| `postLedgerOpeningBalances` | `POST /ledger/opening-balances` | Anfangsbestand eines Geldkontos buchen (gegen 9000 Saldenvorträge, keine Einnahme); einmal je Konto, Korrektur per Storno | ja | `body` |
| `getLedgerReportsEuer` | `GET /ledger/reports/euer` | Einnahmen-Überschuss-Rechnung nach Sphären (netto, mit Umsatzsteuer und Vorsteuer) |  | `from`, `to` |
| `getLedgerReportsBalances` | `GET /ledger/reports/balances` | Summen und Salden je Konto (Anfangsbestand, Soll, Haben, Endbestand) |  | `from`, `to` |
| `getLedgerReportsTreasurerPdf` | `GET /ledger/reports/treasurer.pdf` | Kassenbericht für die Mitgliederversammlung: Bestände je Geldkonto, Einnahmen und Ausgaben nach Sphären und Konten für das Wirtschaftsjahr, das im Jahr `year` beginnt |  | `year` |
| `getLedgerDatevSettings` | `GET /ledger/datev-settings` | DATEV-Kopfdaten (Beraternummer, Mandantennummer, Kontenlänge, Wirtschaftsjahr) |  |  |
| `putLedgerDatevSettings` | `PUT /ledger/datev-settings` | DATEV-Kopfdaten speichern (das Wirtschaftsjahr gehört zu den Buchhaltungs-Einstellungen) | ja | `body` |
| `getLedgerExports` | `GET /ledger/exports` | Bisherige DATEV-Exporte |  |  |
| `postLedgerExportsDatev` | `POST /ledger/exports/datev` | DATEV-Buchungsstapel (EXTF 700) als ZIP erzeugen: neue Buchungen seit dem letzten Export oder alle eines Zeitraums | ja | `body` |
| `getLedgerExportsIdFile` | `GET /ledger/exports/{id}/file` | DATEV-Export herunterladen (immer dieselben Bytes) |  | `id` |
| `getLedgerExportsZ3` | `GET /ledger/exports/z3` | Datenträgerüberlassung für die Betriebsprüfung (GoBD Z3, Beschreibungsstandard): index.xml und CSV-Tabellen eines Wirtschaftsjahres (beginnend im Jahr `year`); jeder Abruf wird protokolliert |  | `year` |
| `getLedgerAccountsCsv` | `GET /ledger/accounts.csv` | Kontenplan als CSV (Konto, Bezeichnung, Art, Sphäre, DATEV-Konto, aktiv, ausgeblendet) |  |  |
| `postLedgerAccountsImportPreview` | `POST /ledger/accounts/import/preview` | Kontenplan-Import probelaufen lassen (schreibt nichts) | ja | `body` |
| `postLedgerAccountsImport` | `POST /ledger/accounts/import` | Kontenplan importieren, wie im Probelauf gezeigt (löscht nie, ändert keine Kontoart) | ja | `body` |
| `postLedgerImportsDatevPreview` | `POST /ledger/imports/datev/preview` | DATEV-Buchungsstapel (Saldenvortrag, laufendes Jahr) probelaufen lassen (schreibt nichts) | ja | `body` |
| `postLedgerImportsDatev` | `POST /ledger/imports/datev` | DATEV-Buchungsstapel buchen, wie im Probelauf gezeigt (Zeilen mit Fehlern und schon importierte werden übersprungen) | ja | `body` |
| `getLedgerImports` | `GET /ledger/imports` | Bisherige DATEV-Importe |  |  |
| `postLedgerImportsIdRollback` | `POST /ledger/imports/{id}/rollback` | DATEV-Import zurücknehmen: storniert jede Buchung des Imports auf ihr Datum (nur solange keine im abgeschlossenen Zeitraum liegt) | ja | `id`, `body` |
| `getReceipts` | `GET /receipts` | Eingangsbelege |  |  |
| `postReceipts` | `POST /receipts` | Eingangsbeleg erfassen (offen; mit `pay` gleich bezahlt und gebucht); warnt bei gleicher Nummer oder Datei | ja | `body` |
| `getExpenseClaims` | `GET /expense-claims` | Eingereichte Auslagen von Mitgliedern (offene zuerst) |  |  |
| `getExpenseClaimsIdFile` | `GET /expense-claims/{id}/file` | Beleg einer Auslage ansehen |  | `id` |
| `postExpenseClaimsIdApprove` | `POST /expense-claims/{id}/approve` | Auslage annehmen: wird ein offener Beleg (Erstattung danach wie jeder Beleg bezahlen) | ja | `id`, `body` |
| `postExpenseClaimsIdReject` | `POST /expense-claims/{id}/reject` | Auslage ablehnen (mit Begründung für das Mitglied) | ja | `id`, `body` |
| `putReceiptsId` | `PUT /receipts/{id}` | Offenen Beleg ändern (bezahlte Belege sind gebucht und fest) | ja | `id`, `body` |
| `postReceiptsSelfIssued` | `POST /receipts/self-issued` | Eigenbeleg für eine Ausgabe ohne fremden Beleg (PDF wird erzeugt und aufbewahrt) | ja | `body` |
| `postReceiptsIdPay` | `POST /receipts/{id}/pay` | Beleg als bezahlt buchen (Ausgabe am Zahltag, Zufluss-/Abflussprinzip) | ja | `id`, `body` |
| `postReceiptsIdVoid` | `POST /receipts/{id}/void` | Beleg ungültig machen; eine Zahlung dazu wird storniert (Gegenbuchung heute) | ja | `id`, `body` |
| `getReceiptsIdFile` | `GET /receipts/{id}/file` | Belegdatei (unverändert, wie hochgeladen) |  | `id` |
| `getLedgerCashBook` | `GET /ledger/cash-book` | Kassenbuch eines Geldkontos: chronologisch, nummeriert, mit laufendem Bestand |  | `accountId`, `from`, `to` |
| `getLedgerCashBookPdf` | `GET /ledger/cash-book.pdf` | Kassenbuch als PDF |  | `accountId`, `from`, `to` |
| `getAllowances` | `GET /allowances` | Übungsleiter- und Ehrenamtspauschalen eines Jahres je Person: gezahlt, anderweitig erklärt, Grenze, Rest |  | `year` |
| `postAllowancesPayments` | `POST /allowances/payments` | Pauschale festhalten (die Auszahlung selbst wird wie jede Ausgabe gebucht); warnt, wenn die steuerfreie Grenze überschritten wird | ja | `body` |
| `deleteAllowancesPaymentsId` | `DELETE /allowances/payments/{id}` | Falsch erfasste Pauschale ungültig machen (sie bleibt als Nachweis erhalten und zählt nicht mehr) | ja | `id`, `body` |
| `putAllowancesDeclarations` | `PUT /allowances/declarations` | Erklärung der Person: im Jahr schon anderweitig genutzter Teil der Pauschale | ja | `body` |
| `getLedgerBudget` | `GET /ledger/budget` | Haushaltsplan eines Wirtschaftsjahres (beginnend im Jahr `year`): Plan und Ist je Einnahmen- und Ausgabenkonto (netto) |  | `year` |
| `putLedgerBudget` | `PUT /ledger/budget` | Planwerte setzen (null entfernt den Plan für das Konto) | ja | `body` |

## 9.19 Spenden (`donations`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getDonationsSettings` | `GET /donations/settings` | Angaben zur Steuerbegünstigung für Zuwendungsbestätigungen |  |  |
| `putDonationsSettings` | `PUT /donations/settings` | Angaben zur Steuerbegünstigung speichern | ja | `body` |
| `getDonations` | `GET /donations` | Spenden eines Jahres mit Bestätigungsstand |  | `year` |
| `postDonations` | `POST /donations` | Spende erfassen: Geld (auf Wunsch gleich ins Journal buchen) oder Sache (mit Wert, Beschreibung und Herkunft) | ja | `body` |
| `postDonationsIdVoid` | `POST /donations/{id}/void` | Falsch erfasste Spende ungültig machen (ohne gültige Bestätigung); eine Buchung dazu wird storniert | ja | `id`, `body` |
| `getDonationsDonors` | `GET /donations/donors` | Spender:innen suchen: frühere Spender:innen und Mitglieder |  | `q` |
| `getDonationReceipts` | `GET /donation-receipts` | Ausgestellte Zuwendungsbestätigungen (ausgestellt im Jahr oder im Folgejahr) |  | `year` |
| `postDonationReceipts` | `POST /donation-receipts` | Zuwendungsbestätigung ausstellen (eine Spende: Einzel-, mehrere: Sammelbestätigung) | ja | `body` |
| `postDonationReceiptsSend` | `POST /donation-receipts/send` | Zuwendungsbestätigungen per E-Mail mit PDF verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet | ja | `body` |
| `postDonationReceiptsLettersPdf` | `POST /donation-receipts/letters.pdf` | Zuwendungsbestätigungen als ein PDF zum Drucken (nach Postleitzahl, für Duplexdruck) | ja | `body` |
| `postDonationReceiptsAnnual` | `POST /donation-receipts/annual` | Jahresbestätigungen: für jede Person mit unbestätigten Spenden des Jahres eine Bestätigung | ja | `body` |
| `getDonationReceiptsIdPdf` | `GET /donation-receipts/{id}/pdf` | PDF der Zuwendungsbestätigung (immer dieselben Bytes) |  | `id` |
| `postDonationReceiptsIdCancel` | `POST /donation-receipts/{id}/cancel` | Bestätigung stornieren (z. B. falsche Angaben); die Spenden lassen sich danach neu bestätigen | ja | `id`, `body` |

## 9.20 Datenschutz (`privacy`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPersonsIdPrivacy` | `GET /persons/{id}/privacy` | Datenschutz einer Person: Einwilligungen, Löschsperre, was eine Anonymisierung verhindert |  | `id` |
| `postPersonsIdConsents` | `POST /persons/{id}/consents` | Einwilligung erfassen (ersetzt keine laufende für denselben Zweck) | ja | `id`, `body` |
| `postConsentsIdWithdraw` | `POST /consents/{id}/withdraw` | Einwilligung widerrufen (Zeitpunkt und Weg werden gespeichert) | ja | `id`, `body` |
| `putPersonsIdLegalHold` | `PUT /persons/{id}/legal-hold` | Löschsperre setzen oder aufheben (blockiert Anonymisierung) | ja | `id`, `body` |
| `postPersonsIdAnonymise` | `POST /persons/{id}/anonymise` | Person anonymisieren (endgültig; Rechnungen und Buchungen behalten ihre Angaben bis zum Ende ihrer Aufbewahrung) | ja | `id`, `body` |
| `getPersonsIdExport` | `GET /persons/{id}/export` | Auskunft nach Art. 15 DSGVO: ZIP mit daten.json und auskunft.pdf; der Abruf wird protokolliert |  | `id` |
| `getPrivacyReview` | `GET /privacy/review` | Ehemalige, deren Austritt länger als die Löschfrist zurückliegt (zur Prüfung, nichts wird ohne Klick gelöscht) |  |  |
| `putPrivacySettings` | `PUT /privacy/settings` | Löschfrist nach Austritt (Monate) | ja | `body` |

## 9.21 Kontakte (`contacts`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getContacts` | `GET /contacts` | Externe Kontakte |  |  |
| `postContacts` | `POST /contacts` | Kontakt anlegen | ja | `body` |
| `getContactsId` | `GET /contacts/{id}` | Kontakt mit ETag für If-Match |  | `id` |
| `patchContactsId` | `PATCH /contacts/{id}` | Kontakt bearbeiten (If-Match erforderlich) | ja | `id`, `body` |
| `postContactsImport` | `POST /contacts/import` | Kontakte gesammelt anlegen | ja | `body` |
| `getContactsIdHistory` | `GET /contacts/{id}/history` | Rechnungen und E-Mails zum Kontakt |  | `id` |

## 9.22 Führungszeugnisse (`proofs`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPoliceChecks` | `GET /police-checks` | Erweiterte Führungszeugnisse (§ 72a SGB VIII): alle, die eines brauchen oder eines vorgelegt haben, mit Status |  |  |
| `getPoliceChecksSettings` | `GET /police-checks/settings` | Gültigkeit eines Führungszeugnisses und Text des Bestätigungsschreibens |  |  |
| `putPoliceChecksSettings` | `PUT /police-checks/settings` | Gültigkeit (gilt für neue Einsichten) und Text des Bestätigungsschreibens ändern; letterTemplate null setzt ihn auf den Standard zurück | ja | `body` |
| `getMembersIdPoliceChecks` | `GET /members/{id}/police-checks` | Führungszeugnis-Einsichten eines Mitglieds, Status und welche Gruppen es verlangen |  | `id` |
| `postMembersIdPoliceChecks` | `POST /members/{id}/police-checks` | Einsicht in ein erweitertes Führungszeugnis festhalten (nur Datum, Prüfer:in, Eintrag ja/nein, Frist; keine Kopie) | ja | `id`, `body` |
| `deleteMembersIdPoliceChecksCheckId` | `DELETE /members/{id}/police-checks/{checkId}` | Einsicht löschen (etwa nach einem Tippfehler) | ja | `id`, `checkId` |
| `postMembersIdPoliceChecksLetterPdf` | `POST /members/{id}/police-checks/letter.pdf` | Bestätigungsschreiben für ein Mitglied: Aufforderung nach § 30a Abs. 2 BZRG und Nachweis für die Gebührenbefreiung | ja | `id`, `body` |
| `postPoliceChecksLettersPdf` | `POST /police-checks/letters.pdf` | Bestätigungsschreiben für mehrere Mitglieder in einem PDF, nach Postleitzahl sortiert | ja | `body` |
| `postPoliceChecksLettersSend` | `POST /police-checks/letters/send` | Bestätigungsschreiben per E-Mail verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet | ja | `body` |

## 9.23 Aufgaben (`tasks`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getTasks` | `GET /tasks` | Aufgaben: offen (Standard), meine oder erledigt |  |  |
| `postTasks` | `POST /tasks` | Aufgabe anlegen (die zugewiesene Person oder jeder Zugang der Gruppe bekommt eine E-Mail) | ja | `body` |
| `getTasksAssignees` | `GET /tasks/assignees` | Wem eine Aufgabe gegeben werden kann (aktive Zugänge) |  |  |
| `getTasksGroups` | `GET /tasks/groups` | Gruppen, an die eine Aufgabe gehen kann, mit der Zahl der zuständigen Zugänge (Zugang und Mitglied sind über die E-Mail-Adresse verbunden) |  |  |
| `patchTasksId` | `PATCH /tasks/{id}` | Aufgabe ändern, zuweisen oder erledigen | ja | `id`, `body` |
| `deleteTasksId` | `DELETE /tasks/{id}` | Aufgabe löschen (Person, die sie angelegt hat, oder Verwaltung) | ja | `id` |


---

