## Warum

Mit `MULTI_TENANT=true` teilen sich mehrere Vereine eine Datenbank. Bisher trennt sie allein der Anwendungscode: Jede Abfrage filtert selbst nach `organization_id`. Ein einziger vergessener Filter zeigt einem Verein die Daten eines anderen, auch Bankverbindungen. ADR 0001 sah für das Hosting deshalb eine zweite Schranke in der Datenbank vor (Row-Level Security). Sie fehlte.

## Was sich ändert

- Jede Anfrage ist an den Verein ihres Hostnamens gebunden, bevor irgendetwas anderes läuft. Alle Abfragen dieser Anfrage laufen unter einer PostgreSQL-Rolle ohne Sonderrechte (`openverein_club`), für die jede Tabelle nur die Zeilen dieses Vereins zeigt und annimmt.
- Der Server richtet Rolle und Regeln beim Start ein, abgeleitet aus dem Schema. Neue Tabellen mit `organization_id` sind damit automatisch geschützt. Eine Tabelle, die keinem Verein zugeordnet werden kann, ist für Anfragen gesperrt.
- Zugriffe, die weder an einen Verein gebunden noch ausdrücklich als Betreiberarbeit gekennzeichnet sind, brechen mit einem Fehler ab, statt alle Vereine zu sehen.
- Auf einem Hostnamen ohne Verein sieht eine Anfrage keine Daten. Nur Routen mit `config: { allClubs: true }` (die Betreiber-API) arbeiten über alle Vereine.
- Der Mailversand und die Hintergrundaufgaben laufen je Verein unter derselben Schranke.

## Bewusst nicht

- Installationen mit einem Verein ändern sich nicht: keine Rolle, keine Regeln, keine Migration.
- Keine eigene Datenbank und kein eigener Schlüssel je Verein. Mit `DATA_KEY` verschlüsselte Felder aller Vereine hängen am selben Schlüssel.
- Die Schranke schützt vor vergessenen Filtern, nicht vor eingeschleustem SQL: Die Verbindung gehört weiter dem Datenbankbesitzer und könnte die Rolle wechseln. Gegen eingeschleustes SQL schützen weiter die gebundenen Parameter von Kysely.

## Folgen

- Mit `MULTI_TENANT=true` braucht die Datenbankverbindung Superuser-Rechte, wie im mitgelieferten Docker-Setup (das Löschen eines Vereins verlangt das schon). Fehlen sie, startet der Server nicht.
- Je Anfrage kommt eine Abfrage für den Hostnamen dazu, und ein Wechsel des Vereins auf einer Verbindung kostet eine weitere.
