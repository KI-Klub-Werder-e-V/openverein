## ADDED Requirements

### Requirement: Austrittsdatum zum Ende des Geschäftsjahres
Das System MUSS (SHALL) als Austrittsregel „zum Ende des Geschäftsjahres“ anbieten und mit ihr das Austrittsdatum auf den letzten Tag des Geschäftsjahres setzen, in dem Kündigungsdatum plus Frist liegen. Das Geschäftsjahr MUSS aus der Einstellung der Buchhaltung kommen und ohne Einstellung das Kalenderjahr sein.

#### Scenario: Geschäftsjahr April bis März
- **WHEN** der Verein das Geschäftsjahr im April beginnen lässt, „zum Ende des Geschäftsjahres“ mit 6 Wochen Frist eingestellt hat und eine Kündigung am 4. Dezember 2026 eingeht
- **THEN** ist das vorgeschlagene Austrittsdatum der 31. März 2027

#### Scenario: Kündigung zu spät für das laufende Geschäftsjahr
- **WHEN** unter derselben Regel eine Kündigung am 1. März 2027 eingeht
- **THEN** ist das vorgeschlagene Austrittsdatum der 31. März 2028, weil die Frist erst im April 2027 und damit im nächsten Geschäftsjahr endet

#### Scenario: Kalenderjahr ohne eigene Einstellung
- **WHEN** der Verein kein anderes Geschäftsjahr eingestellt hat
- **THEN** verhält sich „zum Ende des Geschäftsjahres“ wie „zum Jahresende“ und schlägt den 31. Dezember vor

#### Scenario: Portal nutzt dieselbe Regel
- **WHEN** ein Mitglied im Portal kündigt und der Verein „zum Ende des Geschäftsjahres“ eingestellt hat
- **THEN** zeigt das Portal denselben Vorschlag wie die Verwaltung
