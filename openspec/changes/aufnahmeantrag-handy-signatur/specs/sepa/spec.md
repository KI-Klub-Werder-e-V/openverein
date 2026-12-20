## ADDED Requirements

### Requirement: Handy-Unterschrift für das Lastschriftmandat
Das System MUSS (SHALL) bei aktiver digitaler Unterschrift ohne Touch einen erneuerbaren QR-Code und mit Touch direkt das Zeichenfeld anbieten. Die Übergabe MUSS getrennte zufällige Zugriffe für einmaliges Schreiben und Abholen verwenden und nach spätestens zehn Minuten verfallen.

#### Scenario: Antrag bleibt am PC
- **WHEN** die Person den QR-Code scannt und auf dem Handy unter dem angezeigten Mandat unterschreibt
- **THEN** zeigt der PC die Unterschrift bei unveränderten Eingaben und nur der PC kann diesen Antrag abschicken

#### Scenario: Abgelaufener oder benutzter Code
- **WHEN** jemand einen abgelaufenen, ersetzten oder bereits bestätigten Code öffnet
- **THEN** wird die Eingabe abgelehnt und auf die Erneuerung am PC verwiesen

#### Scenario: Hybridgerät
- **WHEN** der Laptop Touch und Maus unterstützt
- **THEN** ist das Zeichenfeld direkt verfügbar

## MODIFIED Requirements

### Requirement: Digitale Unterschrift im Online-Antrag
Das System MUSS (SHALL) eine Vereinseinstellung „Unterschrift im Online-Antrag" mit den Werten aus, freiwillig und Pflicht (Standard aus) bieten. Ist sie nicht aus und wählt die antragstellende Person im öffentlichen Formular die Lastschrift, MUSS das Formular auf Touchgeräten oder bei erkanntem Stift ein Unterschriftenfeld zeigen, das nur Finger und Stift annimmt, sich leeren lässt, eine zugängliche Beschriftung trägt und Tastaturnutzenden einen Texthinweis gibt. Der Server MUSS die Unterschrift als PNG prüfen (Data-URL `image/png`, PNG-Signatur, gültige Prüfsummen und Chunk-Reihenfolge, nichts nach IEND, höchstens 200 KB) und MUSS sie ablehnen, wenn sie nach dem Entfiltern der Bildzeilen nicht sichtbar ist: Als Tinte zählen nur Pixel, die auf weißem Papier dunkler als Mittelgrau erscheinen, und es MÜSSEN mindestens 50 sein (ein transparentes, weißes oder blasses Bild oder ein einzelner Punkt ist keine Unterschrift). Er MUSS sie kanonisch neu kodieren und sie als Datei mit Zeitstempel und Client-IP am Antrag speichern; bei Pflicht MUSS er einen Lastschrift-Antrag ohne Unterschrift ablehnen. Mit der Unterschrift MUSS das Formular Vereinsname und Gläubiger-ID mitsenden, die es im Mandatstext angezeigt hat; weichen sie von den aktuellen Vereinsdaten ab, MUSS der Server den Antrag mit 409 ablehnen, damit niemand unter einem anderen Wortlaut unterschreibt als dem angezeigten. Der Server MUSS den unterschriebenen Wortlaut (Vereinsname, Gläubiger-ID, Mandatstext) unveränderlich am Antrag speichern. Beim Annehmen MUSS das System ein unterschriebenes Mandats-PDF aus diesem gespeicherten Wortlaut erzeugen, auch wenn der Verein Name oder Gläubiger-ID inzwischen geändert hat (nur Anträge aus der Zeit vor dieser Speicherung nutzen die aktuellen Vereinsdaten), mit Mandatsreferenz, Datum, eingebetteter Unterschrift, Zeitstempel und IP beim Mitglied ablegen, es mit dem Mandat verknüpfen und das Ereignis im Audit-Log in derselben Transaktion festhalten; dieses PDF DARF danach NICHT über die API geändert, ersetzt oder gelöscht werden. Weil es die volle IBAN enthält, DARF es nur aufgelistet oder geöffnet werden, wer IBANs dieses Mitglieds sehen darf (SEPA-Leserecht ohne IBAN-Sperre in dessen Bereich, mit eingerichtetem zweitem Faktor). Kann die gespeicherte Unterschrift nicht eingebettet werden, MUSS sich der Antrag trotzdem annehmen lassen; das Mandat geht dann den Papierweg. Anonymisierung und Bereinigung abgelehnter oder als Spam markierter Anträge MÜSSEN Unterschrift, Zeitpunkt und IP-Adresse löschen; der gespeicherte Wortlaut DARF bleiben, weil er nur Vereinsdaten enthält, und MUSS in der Auskunft nach Art. 15 enthalten sein. Ohne Unterschrift MUSS der bisherige Weg über das PDF zum Ausdrucken erhalten bleiben.

#### Scenario: Pflicht-Unterschrift fehlt
- **WHEN** der Verein die Unterschrift als Pflicht eingestellt hat und ein Antrag mit Lastschrift ohne Unterschrift eingeht
- **THEN** lehnt die API ihn mit 400 und dem Feld `signature` ab

#### Scenario: Keine gültige PNG
- **WHEN** die Unterschrift keine PNG ist, über 200 KB groß ist oder leer ist
- **THEN** lehnt die API den Antrag mit 400 ab und speichert nichts

#### Scenario: Unsichtbare Unterschrift
- **WHEN** die Unterschrift ein vollständig transparentes, rein weißes oder blasses Bild oder nur ein Punkt ist
- **THEN** lehnt die API den Antrag mit 400 und dem Feld `signature` ab

#### Scenario: Vereinsdaten während des Ausfüllens geändert
- **WHEN** der Verein seine Gläubiger-ID ändert, während jemand das Formular ausfüllt, und die Person danach unterschrieben absendet
- **THEN** lehnt die API den Antrag mit 409 ab, und die Person unterschreibt nach dem Neuladen unter dem aktuellen Text

#### Scenario: Unterschriebenes Mandat beim Annehmen
- **WHEN** der Vorstand einen digital unterschriebenen Antrag annimmt
- **THEN** ist das Mandat aktiv, beim Mitglied liegt ein PDF mit Mandatstext, Referenz, Gläubiger-ID, Unterschrift, Zeitstempel und IP, und das Audit-Log enthält `mandate.signed_online`

#### Scenario: Gläubiger-ID zwischen Unterschrift und Annahme geändert
- **WHEN** der Verein seine Gläubiger-ID ändert, nachdem ein digital unterschriebener Antrag eingegangen ist, und ihn danach annimmt
- **THEN** zeigt das unterschriebene Mandats-PDF die Gläubiger-ID und den Mandatstext, unter denen unterschrieben wurde

#### Scenario: Unterschriebenes Mandat ist unveränderlich
- **WHEN** jemand eine neue Fassung des unterschriebenen Mandats hochladen, es umbenennen oder löschen will
- **THEN** lehnt die API das mit 409 ab

#### Scenario: Ohne IBAN-Recht unsichtbar
- **WHEN** ein:e Trainer:in ohne SEPA-Recht die Dateien des Mitglieds abruft
- **THEN** fehlt das unterschriebene Mandat in der Liste, und der direkte Abruf ergibt 404

#### Scenario: Einstellung aus
- **WHEN** die Einstellung aus ist
- **THEN** zeigt das Formular kein Unterschriftenfeld, und das Mandat wartet wie bisher auf die Unterschrift auf Papier, sofern die Bank Online-Mandaten nicht zugestimmt hat

#### Scenario: Eingabe per Maus
- **WHEN** jemand mit Maus oder Touchpad im Antrag oder auf der Handyseite zeichnet
- **THEN** bleibt die Zeichenfläche unverändert und ohne Touch oder erkannten Stift bietet der Antrag nur die QR-Übergabe an
