## Context

Die Ehrungsseite führt Jahr und Jubiläumsstufen in URL-Parametern. Der Versand übernimmt die Mitglieder der jeweiligen Ergebnisliste.

## Goals / Non-Goals

Beide Auswahlen sollen unabhängig und gemeinsam speicherbar sein. Das Jahr bleibt beim Anwenden einer Ansicht erhalten.

## Decisions

Ein optionaler CSV-Parameter birthdayAges filtert die bereits berechtigte Geburtstagsliste. Die diskreten Stufen stammen aus derselben Liste wie die Geburtstagsregel. Die offene Stufe 100 umfasst jeden Geburtstag ab 100. Beide Menüs verwenden dasselbe Markup und die vorhandenen Designklassen.

## Risks / Trade-offs

Die offene Stufe fasst mehrere Geburtsjahrgänge zusammen. Ihr Menütext macht die Bedeutung sichtbar. Fehlende Parameter in älteren Ansichten entsprechen einer leeren Auswahl.
