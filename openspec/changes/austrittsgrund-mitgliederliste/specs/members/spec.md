## ADDED Requirements

### Requirement: Austrittsgrund in der Mitgliederliste
Die Mitgliederliste MUSS (SHALL) den Austrittsgrund als optional auswählbare und sortierbare Spalte anbieten.

#### Scenario: Ehemalige für die Jahreshauptversammlung auswerten
- **WHEN** eine berechtigte Person die Ansicht „Ehemalige“ nach Austrittszeitraum einschränkt und „Austrittsgrund“ einblendet
- **THEN** zeigt die Liste je sichtbarem Mitglied den gespeicherten Grund oder einen Strich für einen fehlenden Wert. Der CSV-Export mit dieser Spaltenauswahl enthält den Grund oder eine leere Zelle
