## Context
Die Vorschlagsabfrage lädt bereits person.last_name. Die bestehende PATCH-Route akzeptiert name allein und protokolliert die Änderung.

## Decisions
Der Server berechnet suggestedName für alle Clients. Fehlende, verschiedene und überlange Familiennamen ergeben den neutralen Vorschlag „Haushalt“. Die bestehende Zahlerauswahl ist unabhängig davon. „Zusammenfassen“ öffnet das Seitenpanel mit dem vorbelegten Namen. Erst „Haushalt anlegen“ speichert. Ein separates Formular im Detail sendet ausschließlich name.

## Risks / Trade-offs
„Haushalt“ kann mehrfach vorkommen. Vor der Bestätigung lässt sich ein unterscheidbarer Name eingeben.
