## Context

`proposeExitDate(noticeDate, weeks, exitAt)` rechnet Kündigungsdatum plus Frist und rundet auf das Periodenende. `periodEnd` zählt ab Januar. Das Geschäftsjahr liegt in `ledger_setting.fiscal_year_start_month` (Standard 1, Zeile je Verein, kann fehlen).

## Decisions

- **Ein sechster Wert statt eines Umbaus von `year_end`.** `year_end` behält seine Bedeutung (31. Dezember). Wer bisher „Jahresende“ gewählt hat, bekommt keine Änderung, auch wenn das Geschäftsjahr später umgestellt wird.
- **Der Monat wird gelesen, nicht kopiert.** `fiscalStartMonth(db, organizationId)` liest die Buchhaltungs-Einstellung bei jeder Berechnung. Ändert der Verein das Geschäftsjahr, folgt der Vorschlag mit. Fehlt die Zeile, gilt Januar.
- **`proposeExitDate` bleibt rein.** Der Monat ist ein vierter Parameter mit Standard 1. Aufrufer aus dem Browser gibt es nicht, alle Berechnungen laufen im Server.
- **Kulanzdatum folgt derselben Regel.** Es ist das Ende des laufenden Zeitraums ohne Frist, hier also das Ende des laufenden Geschäftsjahres. Liegt es nach dem Fristdatum, entfällt es wie bisher.
- **Keine Änderung an Quartal und Halbjahr.** Quartale decken sich bei jedem Beginn zum Quartalsmonat mit dem Kalender. Ein Halbjahr ab Geschäftsjahresbeginn ist ein eigener Fall, den bisher niemand verlangt hat.

## Risks

- Ein Verein, der `fiscal_year_end` wählt und danach das Geschäftsjahr umstellt, bekommt ab sofort andere Vorschläge. Bereits gespeicherte Austrittsdaten ändern sich nicht.
