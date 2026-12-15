## Warum

Tim hat am 15.12.2026 die Einstellungen mit dem Admin-Konto der öffentlichen Demo ausprobiert:

- Farben ließen sich nicht ändern. Die Demo lehnte jede Farbe ab (#194), und auch außerhalb der Demo lehnte OpenVerein helle Farben ab.
- Das Logo ließ sich nicht austauschen. Die Demo sperrte jeden Datei-Upload, auch das Logo (#11: die Demo soll keine Dateien für die Öffentlichkeit hosten). Außerdem las die Vorschau das Logo aus den öffentlichen Anmeldedaten, und die zeigen in der Demo bewusst kein Logo.

Entscheidung: Vereine wählen jede Farbe. Ist sie zu hell für die helle Schrift darauf, weisen die Einstellungen darauf hin, verbieten sie aber nicht.

## Was sich ändert

- Server und Formular nehmen jede Farbe im Format `#rrggbb` an. Unter 4,5:1 Kontrast zur Schrift darauf zeigt die Einstellung den Hinweis „Sehr hell: …“.
- In der Demo lassen sich Farben und Logo ändern und sind in der Verwaltung sichtbar. Die Anmeldeseiten und das Portal der Demo bleiben im Aussehen von OpenVerein, und der Portalname bleibt gesperrt, weil er den Fenstertitel aller Besucher:innen änderte.
- In der Demo ist das Logo der einzige zusätzliche Upload. `/public/logo` liefert es dort nur an angemeldete Besucher:innen und ohne öffentlichen Cache, damit die Demo keine Dateien für die Öffentlichkeit hostet.
- Die Vereinsdaten liefern die Logo-Adresse (`logoUrl`) mit. Die Vorschau in den Einstellungen braucht dafür die öffentlichen Anmeldedaten nicht mehr. Die Adresse nennt die Datei; ein neues Logo bekommt eine neue Adresse. Frühere Adressen mit dem Hash-Präfix gelten für dasselbe Logo weiter.

## Folgen

- Ein Verein kann sich Farben mit schlecht lesbarer Schrift geben. Die Standardfarben bestehen WCAG 2.2 AA weiter, und axe-core prüft im CI die Standardfarben.
