## ADDED Requirements

### Requirement: Helles und dunkles Design
Das System MUSS (SHALL) ein helles und ein dunkles Design anbieten, der Systemeinstellung des Geräts folgen und eine eigene Wahl auf dem Gerät merken. Beide Designs MÜSSEN (SHALL) WCAG 2.2 AA bei den Kontrasten erfüllen. Ausdrucke, Unterschriftenfelder und der auf Websites eingebettete Kalender MÜSSEN (SHALL) hell bleiben.

#### Scenario: Gerät ist dunkel eingestellt
- **WHEN** jemand OpenVerein auf einem dunkel eingestellten Gerät zum ersten Mal öffnet
- **THEN** erscheint das dunkle Design

#### Scenario: Eigene Wahl
- **WHEN** diese Person auf „Helles Design“ umschaltet und die Seite neu lädt
- **THEN** bleibt das helle Design

#### Scenario: Unterschrift im dunklen Design
- **WHEN** jemand im dunklen Design ein SEPA-Mandat unterschreibt
- **THEN** ist die Unterschrift dunkel auf hellem Grund und im PDF lesbar
