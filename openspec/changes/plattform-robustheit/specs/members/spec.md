## ADDED Requirements

### Requirement: Begrenzung öffentlicher Aufnahmeanträge
Das System MUSS (SHALL) je Absender (IPv4-Adresse oder IPv6-/64-Netz) höchstens 5 Aufnahmeanträge pro Stunde über das öffentliche Aufnahmeformular annehmen und je Formular höchstens 60 Anträge pro Stunde, damit ein einzelner Absender die Obergrenze des Vereins nicht allein aufbrauchen kann.

#### Scenario: Ein Absender schickt zu viele Anträge
- **WHEN** derselbe Absender innerhalb einer Stunde einen sechsten Antrag abschickt
- **THEN** antwortet das System mit 429 „Zu viele Anfragen.“, und Anträge anderer Absender werden weiter angenommen
