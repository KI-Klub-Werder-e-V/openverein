## ADDED Requirements

### Requirement: Digitale Unterschrift im Online-Antrag
Das System MUSS (SHALL) eine Vereinseinstellung „Unterschrift im Online-Antrag" mit den Werten aus, freiwillig und Pflicht (Standard aus) bieten. Ist sie nicht aus und wählt die antragstellende Person im öffentlichen Formular die Lastschrift, MUSS das Formular ein Unterschriftenfeld zeigen, das Finger, Stift und Maus annimmt, sich leeren lässt, eine zugängliche Beschriftung trägt und Tastaturnutzenden einen Texthinweis gibt. Der Server MUSS die Unterschrift als PNG prüfen (Data-URL `image/png`, PNG-Signatur, höchstens 200 KB, nicht leer) und sie als Datei mit Zeitstempel und Client-IP am Antrag speichern; bei Pflicht MUSS er einen Lastschrift-Antrag ohne Unterschrift ablehnen. Beim Annehmen MUSS das System ein unterschriebenes Mandats-PDF mit vollständigem Mandatstext, Mandatsreferenz, Gläubiger-ID, Datum, eingebetteter Unterschrift, Zeitstempel und IP beim Mitglied ablegen, es mit dem Mandat verknüpfen und das Ereignis im Audit-Log in derselben Transaktion festhalten; dieses PDF DARF danach NICHT über die API geändert, ersetzt oder gelöscht werden. Ohne Unterschrift MUSS der bisherige Weg über das PDF zum Ausdrucken erhalten bleiben. Eine Übergabe der Unterschrift per QR-Code vom PC aufs Handy ist nicht Teil dieser Anforderung (mögliche Folgearbeit).

#### Scenario: Pflicht-Unterschrift fehlt
- **WHEN** der Verein die Unterschrift als Pflicht eingestellt hat und ein Antrag mit Lastschrift ohne Unterschrift eingeht
- **THEN** lehnt die API ihn mit 400 und dem Feld `signature` ab

#### Scenario: Keine gültige PNG
- **WHEN** die Unterschrift keine PNG ist, über 200 KB groß ist oder leer ist
- **THEN** lehnt die API den Antrag mit 400 ab und speichert nichts

#### Scenario: Unterschriebenes Mandat beim Annehmen
- **WHEN** der Vorstand einen digital unterschriebenen Antrag annimmt
- **THEN** ist das Mandat aktiv, beim Mitglied liegt ein PDF mit Mandatstext, Referenz, Gläubiger-ID, Unterschrift, Zeitstempel und IP, und das Audit-Log enthält `mandate.signed_online`

#### Scenario: Unterschriebenes Mandat ist unveränderlich
- **WHEN** jemand eine neue Fassung des unterschriebenen Mandats hochladen, es umbenennen oder löschen will
- **THEN** lehnt die API das mit 409 ab

#### Scenario: Einstellung aus
- **WHEN** die Einstellung aus ist
- **THEN** zeigt das Formular kein Unterschriftenfeld, und das Mandat wartet wie bisher auf die Unterschrift auf Papier, sofern die Bank Online-Mandaten nicht zugestimmt hat
