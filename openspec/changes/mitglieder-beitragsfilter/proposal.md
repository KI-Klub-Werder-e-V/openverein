## Why

Die Mitgliederliste konnte nach Zahlungsart, Mandatsstatus und offenem Saldo filtern, aber nicht nach **Beitragspflicht** — obwohl „wer ist beitragspflichtig / beitragsfrei" und „wer hat welchen Beitrag" zu den häufigsten Admin-Fragen gehört (Austrittswelle aufräumen, Mahnlauf vorbereiten, Kinder-/Sonderbeiträge prüfen). Beitragspflicht ist im Datenmodell über die Beitragszuordnung abgebildet (genau ein Hauptbeitrag je Zeitpunkt), bisher aber nur im Profil einzeln sichtbar.

## What Changes

- Neue Facette **Beitragspflicht** in der Mitgliederliste mit drei Ausprägungen:
  - **beitragspflichtig** – es gibt eine zum heutigen Tag gültige Haupt-Beitragszuordnung,
  - **beitragsfrei** – keine solche Zuordnung,
  - **ein bestimmter Beitrag** – Mitglieder mit einer aktuell gültigen Zuordnung dieses Beitragsplans (Haupt- oder Zusatzbeitrag).
- Wie die Zahlungsart-Facette an das Recht `fees` gebunden (403 ohne).
- Nutzbar in gespeicherten Ansichten, CSV-/XLSX-Export und Massenaktionen wie jede andere Facette.

## Capabilities

### Modified Capabilities

- `members`: facettierte Suche um die Facette Beitragspflicht erweitert.

## Impact

Keine Migration, kein neues Datenmodell: Der Filter nutzt eine `exists`-Unterabfrage auf `fee_assignment` (wie Mandat und offener Saldo). Neuer Query-Parameter `fee` (`active | none | <fee_plan_id>`) in `memberListQuery`, serverseitiges Gate auf `fees:read`, neues Auswahlfeld „Beitragspflicht" im Filter-Sheet (nur bei Beitragsrecht sichtbar, mit Dropdown der vorhandenen Beiträge).
