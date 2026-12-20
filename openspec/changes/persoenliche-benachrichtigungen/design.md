## Context
Ein Verwaltungszugang gehört einem Verein. Die bestehende Serienmail-Zustellung setzt eine Mitgliedsperson voraus. Zugänge können unabhängig davon existieren.
## Goals / Non-Goals
Handlungsbedarf aus externen Eingängen melden. Keine eigenen Verwaltungsaktionen, Fristen, Serien oder sensiblen Details.
## Decisions
Der Ereigniskatalog steuert Anzeige und Rechte. Audit-Ereignisse erzeugen in derselben Transaktion je abonniertem Zugang einen Auftrag. Der Mailworker teilt Versandbudget und Pause mit dem Serienversand, lädt Konto, Rollen, zweiten Faktor und Mitgliedsbereich vor SMTP neu. Ein neuer Versuch prüft erneut. Keine Adresskopie im Auftrag.
## Risks / Trade-offs
SMTP und Datenbank sind nicht atomar. Ein Absturz nach SMTP-Annahme kann wie beim Serienversand zur Wiederholung führen. Aufträge laufen nach einem Tag ab. Bei vorübergehend verlorenen Rechten wird die Auswahl beim Lesen gefiltert.
