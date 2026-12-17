## Context

Bei horizontalem Auto-Overflow kann auch die vertikale Achse scrollen. Der negative untere Außenabstand der Reiter lässt deren Rahmen einen Pixel über den Innenbereich hinausragen.

## Goals / Non-Goals

Die Leisten sollen ihre Außenmaße und aktiven Markierungen behalten. Die Umbruchregeln der Einstellungen bleiben bestehen.

## Decisions

Ein innerer Schatten zeichnet die Grundlinie hinter den Reitern. Damit entfallen der äußere Rahmen und der ausgleichende negative Abstand. Ein Ausblenden des Überlaufs würde die Markierung abschneiden.

## Risks / Trade-offs

Die Grundlinie muss auch im dunklen Design sichtbar bleiben. Sie verwendet weiterhin den Farbwert aus dem Token `--line`.
