## Context

Rechnungen und Zustellungen referenzieren bereits Personen. Mitgliedschaften sind optional.

## Goals / Non-Goals

Externe Adressen einschließlich importierter Kontakte sind separat pflegbar. Spender ohne expliziten Kontakteintrag bleiben außerhalb des Adressbuchs.

## Decisions

Eine optionale JSONB-Spalte an person kennzeichnet Kontakte und enthält Zusatzfelder. Die Person bleibt die einzige Quelle für Name, E-Mail und Standardadresse. Rechnungen übernehmen beim Ausstellen die abweichende Adresse, falls vorhanden. Mehrere Ansprechpartner werden zeilenweise erfasst. Versand erfolgt an das zentrale Postfach.

Der Kontaktstatus liegt in `contact_details.status`. Ohne Angabe ist ein Kontakt aktiv. Eine Archivierung im Adressbuch lässt die Person für Storno und Mahngebühren bestehen. Als Dubletten archivierte Personen bleiben vom Adressbuch ausgeschlossen.

Kontakt-Tags liegen als optionale Liste in den Zusatzfeldern. Vorschläge stammen aus dem Adressbuch des Vereins. Die bisherige Kontaktart bleibt für Importe erhalten. Fehlt die Tag-Liste, wird eine spezifische Kontaktart als Tag angeboten. Eine bewusst geleerte Liste bleibt leer.

## Risks / Trade-offs

Das vollständige Adressbuch setzt vereinsweite Stammdatenrechte einschließlich E-Mail, Telefon und Notizen voraus. Verlauf und Aktionen prüfen zusätzlich die Rechte des Zielmoduls. Anonymisierung entfernt die Zusatzdaten. CSV legt neue Datensätze an.

## Open Questions

Fehlt bei einem Spender ohne Kontakteintrag die Anschrift, lässt sie sich derzeit weder in der Spendenverwaltung noch im Adressbuch ergänzen. Ohne Anschrift kann der Verein keine Zuwendungsbestätigung ausstellen.

Für einen separaten Change bleibt offen, ob Spender ins Adressbuch aufgenommen oder mit bestehenden Kontakten verknüpft werden sollen, damit der Verein die Anschrift zentral pflegen kann. Wie lassen sich dabei neue Dubletten vermeiden und bereits getrennt erfasste Spender und Kontakte derselben Person sicher zuordnen?
