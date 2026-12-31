## Context
Alle Zuordnungen, Buchungen und Einzüge referenzieren denselben offenen Posten über invoice_id.
## Goals / Non-Goals
Ein Forderungsbestand für alle Zahlungsarten. Bestehende Rechnungen und Nummern bleiben erhalten.
## Decisions
Der historische Tabellenname invoice bleibt für Fremdschlüssel und API bestehen. document_type trennt Forderungen von Rechnungen. Eine interne Referenz identifiziert den Posten auch ohne Dokument. Nur echte ideelle Beiträge dürfen den Rechnungspfad verlassen. PDF und Versand sind getrennte Schritte. Die jüngste externe Bestätigung ersetzt frühere Pläne.
## Risks / Trade-offs
Alte Clients kennen nur die historische Bezeichnung. Für neue Forderungen prüft der Einzug den Versand unter Sperre nochmals. Bei abweichendem Termin ist eine neue externe Ankündigung erforderlich.

## API und Betrieb

- `organization.fee_documents` wird über `GET/PATCH /api/v1/organization` als `feeDocuments` übertragen. `POST /fee-runs` kopiert das Mapping in die Vorschau. `POST /fee-runs/:id/post` akzeptiert das optionale Mapping `documents`. Darin steht der Schlüssel `none` für eine fehlende Zahlungsart und der Wert `none` für den Verzicht auf ein Dokument.
- `invoice.kind` beschreibt den Geschäftsvorfall. `documentType` liefert die Dokumentenart. Bei rechnungslosen Posten ist `number` die Zahlungsreferenz. `invoiceCount` zählt ausschließlich Rechnungen. Die Verteilung steht in `documentCounts`.
- Die Buchung erfolgt nach Prüfung der Vorschau mit der bestehenden Sperre je Verein. Ausschluss überlappender Beitragszeiträume, Zuordnungen, Erlöskonten und die Eindeutigkeit laufender Einzüge bleiben unverändert. Fehler beim Erstellen einer Mitteilung rollen die gesamte Buchung zurück.
- Beim Einzug einer Forderung ohne Rechnung zählt eine passende, erfolgreich versandte SEPA-Mitteilung oder der jüngste explizite Versandnachweis aus `POST /collection-runs/confirm-notice`. Das bisherige Verfahren für klassische Rechnungen bleibt bestehen. Für die Bestätigung und das Buchen ist ein Idempotency-Key erforderlich.
- Migration 0161 ergänzt nur Spalten, Prüfungen und einen Trigger. Vor dem Zurücksetzen der Anwendung auf eine alte Version müssen neue Buchungen ausgeschlossen sein, da alte Clients Dokumentarten nicht auswerten.
- Migration 0162 erweitert die zulässigen Schlüssel in `mail_template`. Beim Einreihen werden vereinseigene Texte oder Standardtexte je Dokumentenart übernommen. Der Versand setzt die gespeicherten Beitragszeiträume und SEPA-Daten ein. Die separate Vorabankündigung zu einer früheren Rechnung behält ihren eigenen Text.
- Der Bankabgleich erkennt B-Referenzen unabhängig vom Rechnungsformat. Der Versand meldet verspätete Ankündigungen separat. Die Prüfung im Worker bleibt bestehen.
- Die Sammelbestätigung verwendet denselben Endpunkt wie die Einzelbestätigung. Alle Posten werden in stabiler Reihenfolge in einer Transaktion geprüft und einzeln protokolliert.
