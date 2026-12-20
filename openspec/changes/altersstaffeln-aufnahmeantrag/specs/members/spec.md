## ADDED Requirements

### Requirement: Beitragspreise im öffentlichen Aufnahmeantrag
Das System MUSS (SHALL) für jeden im öffentlichen Aufnahmeantrag freigegebenen aktiven Tarif die Beträge und das Zahlungsintervall aus der aktuell gültigen Preisfassung anzeigen. Es MUSS eine positive einmalige Aufnahmegebühr getrennt anzeigen.

#### Scenario: Beitrag mit Altersstaffel
- **WHEN** ein freigegebener Tarif Altersobergrenzen in seiner aktuell gültigen Preisfassung hat
- **THEN** zeigt das Formular alle Altersbereiche mit ihrem Betrag und das Intervall, einschließlich des Grundbetrags für ältere Mitglieder, auch ohne eingegebenes Geburtsdatum

#### Scenario: Beitrag ohne Altersstaffel
- **WHEN** ein freigegebener Tarif keine Altersstaffel hat
- **THEN** zeigt das Formular den Grundbetrag und das Intervall in einer Zeile
