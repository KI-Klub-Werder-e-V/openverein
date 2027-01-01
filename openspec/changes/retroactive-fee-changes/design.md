## Context
Haushalte haben einen gemeinsamen Tarif mit einer zahlenden Person. Hauptbeiträge teilen einen Abrechnungsplatz, Zusatzbeiträge haben je Beitragsart einen eigenen Platz.

## Goals / Non-Goals
Offene Zeiträume korrigieren, bestehende Rechnungen und geplante Zuordnungen erhalten. Keine automatische Stornierung und keine Änderung der Altersstaffeln.

## Decisions
Der optionale Parameter replacesAssignmentId benennt die zu ersetzende Zuordnung. Ohne ihn bleibt die bisherige Konfliktprüfung erhalten. Unter der Vereinssperre werden Abrechnung, Preis und Periodengrenzen geprüft, der Vorgänger beendet und die neue Zuordnung mit Audit gespeichert. Haushalte nutzen dieselbe Prüfung für ihre Vorschau. Die Rückkehr zum Einzelbeitrag erfolgt wie bisher durch gemeinsames Beenden und anschließende individuelle Zuordnung.

## Risks / Trade-offs
Historische Haushaltslisten sind nicht versioniert. Die Prüfung verwendet die heutigen Haushaltszugehörigkeiten mit Ein- und Austrittsdaten am Stichtag. Unteilbare Zeiträume dürfen nicht vorzeitig abgeschnitten werden.
