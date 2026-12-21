## Context

Belegliste und Kassenbuch verlinken denselben Datei-Endpunkt. Eingereichte Auslagen haben einen eigenen Datei-Endpunkt. Die Aufrufer übergeben dem gemeinsamen Link ihre jeweilige URL.

## Goals / Non-Goals

Die Datei soll mit Maus, Touch und Tastatur leicht erreichbar sein. Upload und Berechtigungen bleiben beim bestehenden Ablauf.

## Decisions

Ein gemeinsamer nativer Link verwendet die vorhandene Button-Klasse und steht in der Spalte „Beleg“ neben Lieferant oder Buchungstext. Bei eingereichten Auslagen steht er im Listeneintrag. Ein Zusatz für Screenreader nennt Eintrag und neuen Tab.

## Risks / Trade-offs

Die zusätzliche Spalte benötigt horizontalen Platz. Auf schmalen Geräten lässt sich die Tabelle seitlich scrollen.
