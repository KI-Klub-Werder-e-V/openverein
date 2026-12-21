## Why

Issue #233: Jeder Verein hat einen Vorstand (§ 26 BGB). Die Gruppe „Vorstand“ gibt es bereits, eine passende Rolle nicht. Vorstandsmitglieder brauchen heute entweder die Rolle Admin mit vollem Zugriff oder eine selbst angelegte Rolle ohne klaren Ausgangspunkt.

## What Changes

- Eingebaute Rolle „Vorstand“ (`builtin_key` `board`), die jeder Verein mitbekommt, bestehend aus Migration `0149_vorstand_role.sql` und der erweiterten Seed-Funktion `ov_seed_builtin_roles`.
- Rechte: Mitglieder lesen und schreiben; Gruppen lesen; Beiträge, Rechnungen und Buchungen lesen; Spenden lesen; Kommunikation, Dokumente (inkl. Protokolle) und Termine schreiben. Einstellungen, Audit, Importe, API, Bank, SEPA und Führungszeugnisse: kein Zugriff.
- Ausgeblendete Felder: IBAN und interne Notizen.
- Die Rolle ergänzt die Rolle Admin nicht und ersetzt sie nicht. Admin bleibt unverändert.
- Die Rolle hängt nicht an der Gruppe „Vorstand“: Sie ist immer vorhanden, auch wenn der Verein keine Gruppe „Vorstand“ anlegt, und wird nicht automatisch vergeben. Die Gruppe wird nicht automatisch angelegt.
- Bestehende Vereine erhalten die Rolle per Migration. Hat ein Verein bereits eine eigene Rolle „Vorstand“, wird keine eingebaute Rolle angelegt; die eigene Rolle bleibt unverändert.
- Eingebaute Rollen bleiben unveränderlich; die Rolle kann nur kopiert werden.

## Capabilities

### Modified Capabilities

- `groups-and-roles`: eingebaute Rolle Vorstand.

## Impact

- Migration `0149_vorstand_role.sql` (neue Funktion für die Rolle, Nachtrag für bestehende Vereine, Seed-Funktion erweitert).
- Tests: `tests/roles.test.ts`, Playwright `e2e/78-board-role.spec.ts`.
- Keine Änderung an Oberfläche oder API außer dem neuen Eintrag in der Rollenliste.

## Offene Punkte (entschieden)

- Ergänzen statt ersetzen: ergänzen, siehe oben.
- Anlegen: die Rolle entsteht mit jedem Verein, nicht erst beim Anlegen der Gruppe.
- Vereine ohne Gruppe „Vorstand“: bekommen die Rolle trotzdem, sie ist nur ein Rechteprofil.
- Eigene Rolle „Vorstand“ vorhanden: keine neue Rolle, die eigene bleibt.
