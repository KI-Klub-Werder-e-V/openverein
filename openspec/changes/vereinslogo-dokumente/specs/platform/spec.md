## ADDED Requirements

### Requirement: Vereinslogo im PDF-Kopf

Das System MUSS (SHALL) das hinterlegte Logo des ausstellenden Vereins auf den Seiten generierter Vereins-PDFs proportional und mit erhaltener Transparenz im Kopfbereich anzeigen. Die Anwendung MUSS Fensteranschrift, Pflichtangaben und Seitenumbrüche beibehalten. Der neutrale Demo-Platzhalter für fremde Uploads ist ausgenommen. Öffentlich ausgelöste Antragsbestätigungen der Demo müssen die bestehenden Sichtbarkeitsregeln für Demo-Uploads einhalten.

#### Scenario: Logo setzen und ersetzen

- **WHEN** ein Verein sein Logo ändert
- **THEN** verwenden neu erstellte Vereinsdokumente das neue Logo und bereits ausgestellte oder gespeicherte PDFs behalten ihre ursprüngliche Fassung, auch vor dem ersten Download

#### Scenario: Verein ohne Logo

- **WHEN** für den ausstellenden Verein kein Logo hinterlegt ist
- **THEN** bleibt das Layout ohne zusätzlichen Platzbedarf und ohne Logo eines anderen Vereins erhalten

#### Scenario: Rechnung mit Vereinslogo

- **WHEN** eine Rechnung mit Logo ausgestellt wird
- **THEN** steht das Logo auf Seite eins größer links neben dem vollständigen Vereinsnamen und auf Folgeseiten im kompakten Kopf

#### Scenario: Hinterlegte Logodatei unlesbar

- **WHEN** die Logodatei fehlt, ihre Prüfsumme abweicht oder das Bild nicht dekodiert werden kann
- **THEN** protokolliert das System den Fehler und erstellt das Dokument ohne Logo
