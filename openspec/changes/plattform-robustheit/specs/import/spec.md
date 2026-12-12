## ADDED Requirements

### Requirement: Größengrenze des vollständigen Exports
Das System MUSS (SHALL) vor dem Erzeugen eines vollständigen Exports die Größe der gespeicherten Dateien des Vereins summieren und den Export mit 413 „Der Export ist für diese Version zu groß“ ablehnen, bevor eine Datei geladen wird, wenn sie die Einstellung `FULL_EXPORT_MAX_MB` (Voreinstellung 500) übersteigt.

#### Scenario: Zu viele Dateien
- **WHEN** eine Admin-Person einen Gesamtexport startet und die gespeicherten Dateien des Vereins zusammen größer als `FULL_EXPORT_MAX_MB` sind
- **THEN** schlägt der Export-Job mit der Meldung „Der Export ist für diese Version zu groß“ fehl, und es entsteht keine Exportdatei
