## Context

Der Beitragslauf bewertet Zuordnungen pro Mitglied und stellt einem Haushalt eine Rechnung an die zahlende Person aus. Die Rechnung verknüpft gebuchte Zeiträume mit den Zuordnungen.

## Goals / Non-Goals

**Goals:** Festpreis mit genau einer zahlenden Person, zeitliche Abgrenzung zu Einzelbeiträgen, vollständige Prüfung vor Aufnahme.

**Non-Goals:** Automatische Verwandtschaftsprüfung, Rückrechnung bestehender Rechnungen oder regelbasierter Mindestalter.

## Decisions

- Ein Haushaltstarif ist eine Beitragsart mit Mindestzahl und optionaler Höchstzahl. Seine Zuordnungen werden gemeinsam verwaltet. Der Hauptbeitrag der zahlenden Person trägt den Preis; die übrigen Zuordnungen dokumentieren die enthaltenen Mitglieder mit 0 Cent.
- Der Wechsel schließt alte Hauptbeiträge vor dem Stichtag ab und prüft bereits gebuchte Zeiträume. Zusatzbeiträge bleiben bestehen. Die bestehende Verbuchung, zeitabhängige Preise und Storno bleiben nutzbar.
- Öffentliche Anträge speichern den Tarifwunsch und entweder weitere Personen oder einen Hinweis auf ein bestehendes Mitglied. Die Geschäftsstelle bestätigt die Zuordnung. Öffentliche Routen geben keine Mitgliedsdaten aus.

## Risks / Trade-offs

Eine zahlende Person muss bei Festpreistarifen selbst aktives Mitglied des Haushalts sein. Die Kasse kann am Stichtag offene Beitragszeiträume und den Wechsel kontrollieren.
