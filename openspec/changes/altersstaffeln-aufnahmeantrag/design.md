## Context

Die Formular-API wählt schon die jüngste am heutigen Vereinstag gültige Preisfassung je freigegebenem aktivem Tarif. Sie liefert bisher nur den Grundbetrag und das Intervall.

## Goals / Non-Goals

**Goals:** Alle Preise vor Eingabe persönlicher Daten sichtbar machen. Der Betrag der höchsten Altersgruppe ist der Grundbetrag.

**Non-Goals:** Keine Berechnung des individuellen Rechnungsbetrags, keine Änderungen an der Abrechnung und keine Haushaltstarife.

## Decisions

- Ergänze die Altersstaffel und Aufnahmegebühr im bestehenden öffentlichen DTO. Verwende die gemeinsame Intervallbezeichnung und Centformatierung.
- Zeige die Staffeln als Liste für jeden Tarif. Aus den aufsteigenden inklusiven Obergrenzen ergeben sich zusammenhängende Bereiche. Ein Bereich für ältere Mitglieder zeigt den Grundbetrag.
- Weise auf das Alter zu Beginn des Beitragszeitraums hin. Der Verein kann den Eintritt bei der Aufnahme noch ändern.

## Risks / Trade-offs

Die öffentliche Anzeige zeigt die jetzt gültige Preisfassung. Der tatsächliche Beitrag kann sich durch eine spätere Preisfassung oder anteilige Abrechnung unterscheiden.
