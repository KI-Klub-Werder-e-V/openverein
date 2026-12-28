# Design

## Context

Das öffentliche Aufnahmeformular wird ohne App-Shell gerendert. Es lädt Vereinsdaten bereits für den Seitentitel, ruft aber den bestehenden Hook für Vereinsfarben nicht auf. Die primäre Schaltfläche verwendet `--accent`, deshalb bleibt sie dort bei der Standardfarbe. Die ausgeklappte Desktop-Leiste stellt Einstellungen, Hilfe und Abmelden als Flex-Zeile ohne Umbruch dar.

## Goals / Non-Goals

**Goals:**

- Öffentliche Aufnahmeformulare verwenden dieselben Akzentfarben und Hover-Farben wie die primären Aktionen in App und Portal.
- Alle Fußnavigationseinträge bleiben bei der festen Desktop-Leistenbreite sichtbar und bedienbar.
- Regressionen werden in Playwright auf einer öffentlichen Formularroute und bei einer schmalen Desktop-Leiste abgesichert.

**Non-Goals:**

- Änderungen an Vereinsfarb-Einstellungen, Kontrastregeln oder der Gestaltung anderer öffentlicher Seiten.
- Änderungen an Navigationseinträgen, Berechtigungen oder mobilen Tab-Leisten.

## Decisions

- Das Aufnahmeformular verwendet den vorhandenen `useBranding`- und `useBrandColors`-Hook. Dadurch greifen die bestehenden Vereinsfarben, der Standard-Fallback sowie Hell-/Dunkel-Varianten ohne neue API oder Farbimplementierung.
- Die Fußnavigation darf in der ausgeklappten Desktop-Leiste umbrechen und richtet Einträge am Anfang aus. Die eingeklappte Symbolleiste behält ihre bestehende vertikale Anordnung.
- Playwright prüft die tatsächliche berechnete Akzentfarbe des Absenden-Buttons und die Grenzen der Fußnavigation bei 900 px Viewportbreite.

## Risks / Trade-offs

- Vereinsfarben werden nach dem Laden der öffentlichen Branding-Daten angewendet; bis dahin gelten die vorhandenen OpenVerein-Standardfarben.
- Die Fußnavigation kann bei besonders schmalen Desktop-Ansichten auf zwei Zeilen stehen. Das erhält alle Einträge im sichtbaren Bereich und verhindert horizontales Herausragen.
