## Context

Rechnungen und Zustellungen referenzieren bereits Personen. Mitgliedschaften sind optional.

## Goals / Non-Goals

Externe Adressen einschließlich importierter Kontakte sind separat pflegbar. Spender ohne expliziten Kontakteintrag bleiben außerhalb des Adressbuchs.

## Decisions

Eine optionale JSONB-Spalte an person kennzeichnet Kontakte und enthält Zusatzfelder. Die Person bleibt die einzige Quelle für Name, E-Mail und Standardadresse. Rechnungen übernehmen beim Ausstellen die abweichende Adresse, falls vorhanden. Mehrere Ansprechpartner werden zeilenweise erfasst. Versand erfolgt an das zentrale Postfach.

Kontakt-Tags liegen als optionale Liste in den Zusatzfeldern. Vorschläge stammen aus dem Adressbuch des Vereins. Die bisherige Kontaktart bleibt für Importe erhalten. Fehlt die Tag-Liste, wird eine spezifische Kontaktart als Tag angeboten. Eine bewusst geleerte Liste bleibt leer.

## Risks / Trade-offs

Das vollständige Adressbuch setzt vereinsweite Stammdatenrechte einschließlich E-Mail, Telefon und Notizen voraus. Verlauf und Aktionen prüfen zusätzlich die Rechte des Zielmoduls. Anonymisierung entfernt die Zusatzdaten. CSV legt neue Datensätze an.
