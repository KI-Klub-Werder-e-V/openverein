## Context

Der Ehrungsbericht berechnet Jubiläen für ein Kalenderjahr. Die Ansichtenverwaltung speichert bereits URL-Parameter mit Vereins-, Eigentümer- und Rollenzuordnung.

## Goals / Non-Goals

Die Jubiläumsliste erhält denselben Ansichtenwähler wie die Mitgliederliste. Der Filter gilt für die Liste und deren manuelle E-Mail-Aktion. Für automatische Glückwunsch-E-Mails gilt weiterhin die fachliche Jubiläumsregel.

## Decisions

- `GET /api/v1/reports/honours` akzeptiert optional `anniversaryYears` als kommaseparierte Auswahl. Nur die Jubiläumsliste wird damit gefiltert.
- Die Oberfläche führt das Jahr und die Auswahl in getrennten URL-Parametern. Eine Ehrungsansicht speichert ausschließlich die Jubiläumsstufen. Beim Auswählen bleibt das Kalenderjahr erhalten.
- Die Migration `0141_saved_view_scope.sql` ergänzt `saved_view` um einen Bereich mit Standardwert für bestehende Mitgliederlistenansichten. Die bestehende Ansichten-API liefert standardmäßig Mitgliederlistenansichten und akzeptiert den Ehrungsbereich als eigenen Kontext.
- Der gemeinsame Ansichtenwähler verwendet je Bereich passende Vorgaben. Die Jubiläumsauswahl übernimmt das Menü und die Checkboxen des Spaltenwählers.

## Risks / Trade-offs

Die API prüft den Bereich auch beim Löschen und wendet die bestehende Vereins-, Eigentümer- und Rollenprüfung an. Ein direkter Aufruf des Ehrungsberichts unterliegt weiterhin den Rechten der betrachtenden Person.
