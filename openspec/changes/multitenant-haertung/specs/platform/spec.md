## ADDED Requirements

### Requirement: Datenbank trennt Vereine per Row-Level Security
Das System MUSS (SHALL) mandantenbezogene Abfragen über PostgreSQL Row-Level Security (`openverein_app` mit `app.current_org_id`) auf `organization`, allen Tabellen mit `organization_id` (außer `operator_event`) und ihren Kind-Tabellen isolieren. Bei `MULTI_TENANT=true` MUSS der Serverstart abbrechen, wenn die Rollen `openverein_app` oder `openverein_operator` fehlen oder nicht nutzbar sind.

#### Scenario: Vergessener Filter in der Anwendung
- **WHEN** eine Abfrage im Kontext von Verein A ohne `organization_id`-Filter ausgeführt wird
- **THEN** liefert PostgreSQL ausschließlich Zeilen von Verein A

#### Scenario: Fehlende Rollen beim Start
- **WHEN** der Server mit `MULTI_TENANT=true` gegen eine Datenbank ohne `openverein_app` oder `openverein_operator` startet
- **THEN** bricht der Start mit einer Fehlermeldung ab

### Requirement: Eigener Datenverschlüsselungsschlüssel je Verein
Jeder Verein MUSS (SHALL) einen eigenen 32-Byte-Datenschlüssel (`organization.data_key_encrypted`, verschlüsselt mit dem Master-KEK aus `DATA_KEY`) erhalten, mit dem sensible Felder (`v2:`) und Binärdaten (`OV2\0`, `OVS2`) verschlüsselt werden. Bestehende `v1:`-Daten MÜSSEN weiterhin entschlüsselbar bleiben, und der Vereinsschlüssel DARF NICHT im Gesamtexport erscheinen.

#### Scenario: Schlüssel-Isolation zwischen Vereinen
- **WHEN** ein Geheimnis von Verein A mit dessen DEK (`v2:`) verschlüsselt wird
- **THEN** schlägt die Entschlüsselung mit dem DEK von Verein B fehl

### Requirement: Mandantengetrennter Dateispeicher und Sicherungsprüfung
Hochgeladene Dateien MÜSSEN (SHALL) unter `FILES_DIR/<orgId>/<sha[:2]>/<sha>` abgelegt werden, mit Lese-Fallback auf das bisherige globale Layout. `ovctl backup` MUSS beide Pfade bei der Vollständigkeitsprüfung anerkennen.

#### Scenario: Sicherung nach Datei-Upload
- **WHEN** eine Datei in einem Verein hochgeladen wurde und `./ovctl backup` läuft
- **THEN** erkennt die Vollständigkeitsprüfung die Datei unter `files/<orgId>/<ab>/<sha>` ohne Fehler

### Requirement: Streaming-Gesamtexport und Non-Superuser-Purge
Der Gesamtexport MUSS (SHALL) dateibasiert gestreamt und für gespeicherte Exporte chunked (`OVS2`) verschlüsselt werden, ohne Schreib- oder Stream-Fehler als fehlende Datei zu maskieren. Das vollständige Löschen eines Vereins (`ov_purge_tenant`) MUSS ohne Datenbank-Superuser und ohne `session_replication_role = replica` funktionieren, während `operator_event` unveränderlich bleibt.

#### Scenario: Löschen eines Vereins mit GoBD-Belegen ohne Superuser
- **WHEN** ein Betreiber über die Rolle `openverein_operator` einen Verein mit ausgestellten Rechnungen und Journal-Einträgen löscht
- **THEN** werden alle Daten und Dateien des Vereins sauber gelöscht, während `operator_event` erhalten und unveränderlich bleibt

### Requirement: Der Hostname bestimmt den Verein einer Anfrage

Mit `MULTI_TENANT=true` MUSS jede Anfrage an den Verein ihres Hostnamens gebunden sein, bevor Daten gelesen werden. Ausgenommen sind die Betreiber-API und Werkzeugaufrufe, die `/mcp` an die eigene API richtet.

#### Scenario: Sitzung unter fremder Adresse

- **WHEN** eine Sitzung von Verein A an den Hostnamen von Verein B gesendet wird
- **THEN** antwortet die API mit 401

#### Scenario: Unbekannter Hostname

- **WHEN** eine Anfrage auf einem Hostnamen ohne Verein ankommt
- **THEN** sieht sie keine Vereinsdaten, auch wenn die Abfrage keinen Filter setzt
