## MODIFIED Requirements

### Requirement: Anonymisierung
Das System MUSS (SHALL) eine Person anonymisieren, indem Profilfelder, Kontaktdaten, benutzerdefinierte Felder und Dateien gelöscht oder ersetzt werden, während Finanzdokumente ihren Identitäts-Snapshot bis zum Ende ihrer eigenen Aufbewahrungsfrist behalten und der Personendatensatz eine opake ID behält; solange offene Posten oder aktive Mandate bestehen, MUSS die Anonymisierung gesperrt sein. Freitext, den der Verein über die Person geschrieben hat, MUSS (SHALL) dabei geleert oder ersetzt werden, auch an Ausleihen, Arbeitsstunden und individuellen Beiträgen; jede Freitextspalte einer Tabelle mit Personen- oder Mitgliedsbezug MUSS (SHALL) in einer Liste stehen, die sagt, was die Löschung mit ihr macht oder warum sie als Beleg bleibt.

#### Scenario: Durch offenen Posten blockiert
- **WHEN** ein Admin eine Person mit einer offenen Rechnung anonymisiert
- **THEN** lehnt das System ab und nennt den offenen Posten

#### Scenario: Rechnung behält Snapshot
- **WHEN** ein ehemaliges Mitglied ohne offene Posten anonymisiert wird
- **THEN** zeigt das Profil keine personenbezogenen Daten und die ausgestellten Rechnungen zeigen weiterhin den ursprünglichen Namen und die ursprüngliche Adresse

#### Scenario: Freitext geht mit
- **WHEN** ein ehemaliges Mitglied mit einer Ausleihnotiz, eingetragenen Arbeitsstunden und einem begründeten individuellen Beitrag anonymisiert wird
- **THEN** sind Ausleihnotiz, Stundenbeschreibung und Begründung leer oder durch „Anonymisiert“ ersetzt, Ausleihe, Stunden und Beitrag bleiben bestehen

#### Scenario: Neue Freitextspalte
- **WHEN** eine Migration einer Tabelle mit Personen- oder Mitgliedsbezug eine Freitextspalte hinzufügt, die in der Liste fehlt
- **THEN** schlägt der Test fehl, bis die Spalte mit ihrer Behandlung bei der Löschung eingetragen ist
