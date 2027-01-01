## Context

Jede Mitgliedschaft liefert einen Eintritt und optionalen Austritt. Die Auswertung prüft den Bestand am Ehrungstag.

## Goals / Non-Goals

Die Regel gilt ausschließlich für die Jubiläumsliste. Aufnahme, automatische Grüße, Geburtstage und verliehene Ehrungen bleiben unabhängig.

## Decisions

Eine nullable Spalte erlaubt ein Update ohne Datenumschreibung. Der bestehende PATCH übernimmt Versionierung und Audit. Die API berechnet den Stichtag mit sameDay einmal pro Mitgliedschaft und liefert die wirksame Grenze mit. Die Obergrenze von 120 entspricht den Altersfiltern.

## Risks / Trade-offs

Ein verschobener Stichtag kann das Geburtsdatum offenlegen. Die API muss das Geburtsdatenrecht berücksichtigen. Fehlerhafte Datensätze erhalten separate Hinweise innerhalb des erlaubten Mitgliederumfangs.
