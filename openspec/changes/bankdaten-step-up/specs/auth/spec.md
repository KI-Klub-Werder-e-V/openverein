## ADDED Requirements

### Requirement: Step-up für Bankverbindung und Unterschrift des Vereins
Das System MUSS (SHALL) für das Ändern der Bankverbindung des Vereins (IBAN, BIC, Bankname), der Gläubiger-ID und das Setzen oder Entfernen der hinterlegten Unterschrift eine Person mit frischer Bestätigung des zweiten Faktors aus den letzten 10 Minuten verlangen. Klassische API-Schlüssel und Agenten DÜRFEN (SHALL NOT) diese Änderungen ausführen. Das erneute Speichern des bereits hinterlegten Werts und das Ändern anderer Vereinsdaten MUSS (SHALL) ohne diese Bestätigung möglich bleiben.

#### Scenario: Veraltete Bestätigung
- **WHEN** ein Admin, dessen letzte Bestätigung des zweiten Faktors 60 Minuten zurückliegt, die IBAN des Vereins ändert
- **THEN** fragt das System nach einer frischen Bestätigung, und die IBAN bleibt unverändert, bis sie vorliegt

#### Scenario: Kein zweiter Faktor eingerichtet
- **WHEN** ein eingeladener Admin ohne eingerichteten zweiten Faktor die Bankverbindung ändert
- **THEN** lehnt das System mit `totp-required` ab

#### Scenario: API-Schlüssel
- **WHEN** ein klassischer API-Schlüssel mit Admin-Rolle die IBAN des Vereins ändert
- **THEN** lehnt das System mit `person-required` ab

#### Scenario: Andere Vereinsdaten
- **WHEN** ein Admin mit veralteter Bestätigung den Namen, die Adresse oder das Zahlungsziel ändert, oder die bereits hinterlegte IBAN erneut speichert
- **THEN** gelingt das ohne neue Bestätigung

#### Scenario: Unterschrift
- **WHEN** ein Admin mit veralteter Bestätigung die Unterschrift hochlädt oder entfernt
- **THEN** fragt das System nach einer frischen Bestätigung
