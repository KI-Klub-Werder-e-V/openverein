## Context

Der Editor enthält bereits Vorlagen, Anreden mit Platzhaltern und Bedingungen. Der bestehende Briefkopf positioniert die Anschrift für Fensterumschläge.

## Goals / Non-Goals

Ein Entwurf für beide Kanäle. Der PDF-Abruf löst keinen Versand aus. Eigenes Briefpapier und Unterschrift bleiben offen.

## Decisions

- Zwei POST-Routen prüfen Auswahl, Kommunikations-, Mitglieder- und Adressrechte. Beim PDF-Abruf wird die konkrete Auswahl erneut geprüft.
- Die Vorschau zeigt die PDF-Datei des ausgewählten Mitglieds. Der Brief übernimmt die Textfassung des Editors einschließlich Links. Die Anrede bleibt Teil des Entwurfs.
- Der gemeinsame DIN-5008-Briefkopf enthält das vorhandene Logo sowie Ort und Vereinsdatum. Jeder Brief beginnt auf der nächsten Seite, ohne eingefügte Leerseiten.

## Risks / Trade-offs

Eine unvollständige Anschrift verhindert den jeweiligen Brief. Die Oberfläche nennt Ausschlüsse. Ein gemeinsames PDF-Dokument nutzt Schriftarten und Logo für den gesamten Stapel.

Die Auswahl schließt ehemalige Mitglieder und „Keine Post“ aus. Für den Absender werden Straße, Postleitzahl und Ort benötigt. Die Prüfung der Mitgliederdaten erfolgt im Lesebereich der Mitgliederverwaltung und im Schreibbereich der Kommunikation. Der Audit-Eintrag enthält nur die Anzahl der erzeugten Briefe.

Pro Abruf gelten höchstens 5.000 Empfänger und fünf Millionen Zeichen nach dem Einsetzen der Platzhalter, um den Aufwand der PDF-Erstellung zu begrenzen. Fertige Seiten werden vor dem nächsten Brief aus dem Seitenpuffer geschrieben.

Die Empfängerermittlung meldet aktuelle Mitglieder ohne E-Mail separat. Beim Senden entscheidet die tatsächlich aufgelöste Auswahl. Der Browser fordert für die druckbaren Mitglieder anschließend automatisch ein PDF mit dem gesendeten Entwurf an. Der Server prüft erneut, dass die E-Mail-Adresse fehlt. Fehler beim Erstellen des PDFs lassen sich ohne erneuten Versand beheben. Der manuelle Briefexport bleibt unabhängig.

Der Empfängerfilter der Nachricht speichert beim Versand die IDs der druckbaren Briefe, auch als leere Liste. Ausblenden schließt nur den Hinweis. Die Detailansicht bietet die erneute Erstellung aus dem gespeicherten Text mit aktuellen Anschriften und Datum nach erneuter Rechteprüfung an. Dadurch wird kein zweites Dokument mit personenbezogenen Daten archiviert. Bei älteren Nachrichten ohne gespeicherte Briefauswahl ist nur eine gekennzeichnete Rekonstruktion aus der damaligen Auswahl und den heutigen Daten möglich. Bereits per E-Mail angeschriebene Mitglieder bleiben dabei außen vor.
