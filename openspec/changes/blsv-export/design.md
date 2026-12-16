## Context

Die Statistik zählt natürliche Personen zum 1. Januar. Der BLSV benötigt zusätzlich deren gültige Gruppenzuordnungen aller Gruppenarten.

## Goals / Non-Goals

Der bisherige Bericht bleibt Standard. Die Meldung wird lokal heruntergeladen. Die Übermittlung an den Verband bleibt beim Verein.

## Decisions

- Optionale Ziffernfolge je Gruppe ohne Eindeutigkeitszwang. Der Stichtag bestimmt die Mitgliedschaften, es gilt die aktuell konfigurierte Nummer.
- Pro Mitglied eine Zeile mit eindeutigen, kommagetrennten Kennzeichen gemäß [verein360-Leitfaden, Seite 8](https://bayern.verein360.de/wp-content/uploads/2025/06/Leitfaden_verein360_manager.pdf#page=8).
- Die vorhandene ZIP-Funktion verpackt ein einzelnes XLSX-Blatt mit Textzellen. So bleiben Datumsformat und Kennzeichen erhalten und Namen werden nie als Formeln ausgeführt.
- Dieselben vereinsweiten Rechte und Feldsperren wie bei der Statistik, Exportprotokoll ohne Personendaten. Bei Lücken nennt die API Mitgliedsnummer und fehlende Angaben.

## Risks / Trade-offs

Titel und Namenszusatz haben keine eigenen Stammdatenfelder und bleiben leer. Eine unvollständige Meldung wird blockiert, damit niemand unbemerkt fehlt.
