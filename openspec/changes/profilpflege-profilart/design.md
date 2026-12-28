## Decisions

Die Organisationsantwort liefert die Verfügbarkeit aus der vorhandenen Profilartenliste. Beide Schreibwege sperren dieselbe Vereinszeile. Eine Migration korrigiert bestehende Werte und bewahrt die bisherige Freigabe bei Vereinen mit Profilarten. Gruppenregeln werden nur bei verfügbarer Profilpflege wirksam.

Das Mitgliederverzeichnis hat einen eigenen Schalter pro Mitglied. Die Einstellung wird am Mitglied gespeichert und benötigt kein Website-Profil. Verborgene Profile und bestehende Gruppenverbote schließen Einträge weiterhin aus. Die Änderung ist nur über den eigenen Portalzugang möglich und wird mit dem Audit-Ereignis in einer Transaktion gespeichert.

## Risks / Trade-offs

Bei Änderungen in zwei Browserfenstern schützt die bestehende Versionsprüfung veraltete Eingaben.
