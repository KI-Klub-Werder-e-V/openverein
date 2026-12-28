## MODIFIED Requirements

### Requirement: Modulberechtigungen und eingebaute Rollen
Das System MUSS (SHALL) je Modul `none`, `read` oder `write` vergeben (Mitglieder, Personen, Gruppen, Beiträge, Rechnungen, SEPA, Bank, Buchhaltung, Spenden, Kommunikation, Dokumente, Einstellungen, Audit, Importe / Exporte, API) und die eingebauten Rollen Admin, Kassenwart:in, Abteilungsleitung, Trainer:in, Vorstand, Mitglied (Portal), Steuerberater:in und Kassenprüfer:in mitliefern, die nicht bearbeitet, nur kopiert werden können; Admins und externe Benutzer:innen wie die Steuerberater:in müssen keine Mitglieder sein, und es gibt keine Platzbegrenzung.

#### Scenario: Eingebaute Rolle unveränderlich
- **WHEN** ein Admin die eingebaute Rolle Kassenwart:in bearbeitet
- **THEN** lehnt das System ab und bietet an, sie in eine eigene Rolle zu kopieren

#### Scenario: Externe Steuerberater:in
- **WHEN** ein Admin eine Benutzer:in für die Steuerberater:in ohne Mitgliedsdatensatz anlegt
- **THEN** kann sich die Benutzer:in mit der Rolle Steuerberater:in anmelden


## ADDED Requirements

### Requirement: Eingebaute Rolle Vorstand
Das System MUSS (SHALL) die eingebaute Rolle Vorstand in jedem Verein anlegen, unabhängig davon, ob der Verein eine Gruppe „Vorstand“ hat, und DARF NICHT (SHALL NOT) sie automatisch vergeben. Die Rolle MUSS den zweiten Faktor verlangen.

#### Scenario: Eingebaute Rolle Vorstand
- **WHEN** ein Admin einem Vorstandsmitglied die eingebaute Rolle Vorstand gibt
- **THEN** kann die Person Mitglieder lesen und schreiben, Beiträge, Rechnungen und Buchungen lesen, Dokumente und Protokolle schreiben und Termine schreiben, sieht IBAN und interne Notizen nicht und hat keinen Zugriff auf Einstellungen, Zugänge, API, Audit und Führungszeugnisse

#### Scenario: Vorstand-Rolle neben Admin
- **WHEN** ein Verein die Rolle Vorstand hat und die Admin-Rolle unverändert bleibt
- **THEN** behält die Admin-Rolle alle Rechte, und die Rolle Vorstand ändert nichts daran

#### Scenario: Eigene Rolle Vorstand vorhanden
- **WHEN** ein Verein bereits eine eigene Rolle mit dem Namen „Vorstand“ hat
- **THEN** legt das System keine eingebaute Rolle Vorstand an, und die eigene Rolle bleibt unverändert
