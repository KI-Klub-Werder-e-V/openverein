# OpenVerein-Anleitung

Die Anleitung für alle, die OpenVerein im Verein einsetzen: Vorstand, Kasse und Verwaltung. Jeder Schritt nennt den Weg durch das Menü und die Beschriftungen genau so, wie sie in der App stehen. Wo OpenVerein etwas noch nicht kann, steht es dabei.

| Kapitel | Worum es geht |
|---|---|
| [1. Erste Schritte](01-erste-schritte.md) | Installation auf dem eigenen Server, Einrichtung, Zugänge und Rollen, zweiter Faktor, Mitglieder aus einem anderen Programm übernehmen |
| [2. Mitglieder und Vereinsleben](02-mitglieder-und-vereinsleben.md) | Mitglieder, Gruppen, Aufnahmeanträge, Termine, E-Mails, Dokumente, Inventar, Umfragen, Versammlungen, Führungszeugnisse, Mitgliederportal, Datenschutz |
| [3. Beiträge und Rechnungen](03-beitraege-und-rechnungen.md) | Beitragsarten, Beitragslauf, Rechnungen, Angebote, E-Rechnung, Zahlungen von Hand, Mahnwesen |
| [4. Bank und SEPA](04-bank-und-sepa.md) | Kontoauszüge einlesen, Zahlungen Rechnungen zuordnen, Buchungsregeln, Bewegungen ohne Rechnung buchen, SEPA-Lastschrift Schritt für Schritt, Überweisungen |
| [5. Buchhaltung und Spenden](05-buchhaltung-und-spenden.md) | Kontenplan, Sphären, Belege, Kassenbuch, Auslagen, Pauschalen, Haushalt, Spenden und Zuwendungsbestätigungen, Jahresabschluss, DATEV |
| [6. Mit KI arbeiten](06-ki-api-und-automatisierung.md) | Diese Anleitung einer KI geben, die KI direkt mit dem Verein verbinden (MCP), API, `ov`-Befehl, Webhooks |
| [7. Begriffe](07-begriffe.md) | Welches Wort der App welchem Namen in API und MCP entspricht, Regeln der API, was OpenVerein nicht macht |
| [8. Grenzen und Fehlermeldungen](08-grenzen.md) | Jede feste Grenze, die Meldung dazu im Wortlaut und was Du dann tust |
| [9. Werkzeuge](09-werkzeuge.md) | Alle Operationen, die ein KI-Assistent über MCP aufrufen kann, aus dem Code erzeugt |

## Für KI-Assistenten

[`openverein-komplett.md`](openverein-komplett.md) enthält alle Kapitel in einer Datei. Lade sie in ChatGPT, Claude oder einen anderen Assistenten und stell Deine Frage, zum Beispiel: „Wir haben unsere Kontoauszüge eingelesen. Wie ordnen wir einer Kontobewegung eine Rechnung zu?“

Die Datei wird aus den Kapiteln erzeugt, Kapitel 9 aus dem Code: `npm run docs`. Die Datei [`llms.txt`](https://github.com/KI-Klub-Werder-e-V/openverein/blob/main/llms.txt) im Hauptordner nennt alle Kapitel mit Link und einem Satz dazu, für KI-Assistenten, die eine Seite selbst lesen können.

## Kurzfassungen

- [Handbuch für die Kasse](../handbuch-kasse.md): ein Vereinsjahr von den Beiträgen bis zur Steuerberatung auf einer Seite.
- [Handbuch für Vorstand und Verwaltung](../handbuch-verwaltung.md)
- [Verfahrensdokumentation (Vorlage)](../verfahrensdokumentation.md) nach GoBD

Fehler gefunden oder etwas fehlt? Schreib ein [Issue auf GitHub](https://github.com/KI-Klub-Werder-e-V/openverein/issues).
