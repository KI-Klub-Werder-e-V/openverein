# Design

## Context

Die Gruppenansicht lädt Mitglieder nach Datum. Die bisherige Beitragsanzahl umfasst auch künftige Zuordnungen und wird für den Löschhinweis gebraucht.

## Goals / Non-Goals

Die Übersicht zeigt gültige Zuordnungen unabhängig von Abrechnung und Mitgliedsstatus. Die bisherige Zählung und alle Schreibwege bleiben erhalten.

## Decisions

GET /fee-plans/:id/members verwendet das Vereinsdatum als Standard und prüft beide heutigen Lesebereiche. EXISTS liefert jedes Mitglied einmal. Nur ID, Namensfelder und Status werden übertragen. Die gemeinsame Komponente zählt die sichtbaren Zeilen und startet wie bisher mit dem lokalen Datum.

## Risks / Trade-offs

Die Liste wächst linear mit der Mitgliederzahl. Eine schmale Antwort vermeidet zusätzliche Gruppen- und Kontaktdaten. Der bisherige Gesamtwert wird im Panel zeitlich gekennzeichnet.
