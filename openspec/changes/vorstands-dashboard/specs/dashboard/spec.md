## ADDED Requirements

### Requirement: Kennzahlen in der Übersicht
Das System MUSS (SHALL) in der Übersicht als pro Zugang ausblendbare Abschnitte bereitstellen: direkt unter den Mitgliederzahlen die Mitgliederentwicklung der letzten 24 Monate samt Alters-/Abteilungsstruktur, dazu Finanzkennzahlen und klickbare Aufgaben-Kacheln. Finanzkennzahlen DÜRFEN NUR Zugängen mit dem Recht `fees:read` erscheinen. Alle Mitgliederzahlen MÜSSEN im Sicht-Scope des Zugangs liegen; gezeigt werden NUR Aggregate, keine personenbezogenen Einzeldaten.

#### Scenario: Entwicklung und Struktur unter den Mitgliederzahlen
- **WHEN** ein Zugang mit Mitglieder-Leserecht die Übersicht öffnet
- **THEN** erscheint unter „Mitglieder in Zahlen“ ein Abschnitt mit der Entwicklungskurve der letzten 24 Monate und der Struktur (Alter, Geschlecht, Abteilungen)

#### Scenario: Abteilungs-Scope
- **WHEN** eine Abteilungsleitung die Übersicht öffnet
- **THEN** zählen Mitgliederentwicklung und Struktur nur Mitglieder ihrer Abteilung

#### Scenario: Finanzabschnitt nur mit Beitragsrecht
- **WHEN** ein:e Trainer:in ohne das Recht `fees:read` die Übersicht öffnet
- **THEN** erscheint kein Finanzabschnitt, und der Finanz-Endpunkt antwortet mit 403

#### Scenario: Aufgaben-Kachel verlinkt gefiltert
- **WHEN** die Kachel „Mitglieder ohne E-Mail“ in der Übersicht angeklickt wird
- **THEN** öffnet sich die Mitgliederliste, gefiltert auf fehlende E-Mail-Adressen, und zeigt dieselbe Anzahl wie die Kachel

#### Scenario: Beitrags-Soll spiegelt den Beitragsfilter
- **WHEN** der Finanzabschnitt das jährliche Beitrags-Soll ausweist
- **THEN** zählt es nur zum Stichtag gültige Haupt-Zuordnungen mit effektivem Betrag über 0 €, mit derselben Logik wie der Beitragspflicht-Filter

#### Scenario: Übersicht-Abschnitt ausblendbar
- **WHEN** ein Zugang den Übersicht-Abschnitt „Was ansteht“ ausblendet
- **THEN** bleibt er bei diesem Zugang dauerhaft verborgen, gemäß der gespeicherten Anordnung

#### Scenario: Eine Definition von „Mitglied“ für alle Kennzahlen
- **WHEN** ein Abschnitt der Übersicht Mitglieder zählt (Entwicklung, Struktur, Beitragspflicht, Zahlungsart, Aufgaben-Kacheln)
- **THEN** zählt er dieselbe Menge: beigetreten, nicht ausgetreten, kein Aufnahmeantrag — Gekündigte eingeschlossen, solange ihr Austrittsdatum nicht erreicht ist
- **AND** die Übersicht benennt diese Grundlage, weil „Aktive Mitglieder“ nur den Status zählt und deshalb niedriger liegen kann

#### Scenario: Geschlechterstruktur unterschlägt niemanden
- **WHEN** Mitglieder ohne Geschlechtsangabe geführt werden
- **THEN** erscheinen sie als „ohne Angabe“, und die Summe der Struktur entspricht der Zahl der gezählten Mitglieder
