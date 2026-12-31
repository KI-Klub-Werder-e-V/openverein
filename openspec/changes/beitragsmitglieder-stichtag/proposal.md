# Proposal

## Why

Für Issue #301 sollen Vereine direkt am Beitrag prüfen können, wem er an einem bestimmten Tag zugeordnet ist.

## What Changes

Gruppen und Beiträge teilen die Übersicht „Mitglieder am“ mit Stichtag, Anzahl und Profil-Links.

## Capabilities

### New Capabilities

### Modified Capabilities

- `fees` erhält eine lesende Stichtagsübersicht der Beitragszuordnungen.

## Impact

Eine GET-Route und eine gemeinsame React-Komponente nutzen die vorhandenen Tabellen. Abrechnung und Schreibvorgänge bleiben unverändert.
