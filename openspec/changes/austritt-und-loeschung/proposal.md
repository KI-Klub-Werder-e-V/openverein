## Why

Eine Kündigung, die der Vorstand aus dem Portal übernimmt, wirkte anders als eine Kündigung in der Mitgliederverwaltung: Die Beitragszuordnungen liefen über das Austrittsdatum hinaus weiter, und weil nicht festgehalten wurde, was die Kündigung beendet hatte, stellte das Zurücknehmen die Gruppen und Beiträge nicht wieder her. Außerdem ließ die Anonymisierung Freitext zurück, den der Verein über die Person geschrieben hatte: Notizen zu Ausleihen, Beschreibungen von Arbeitsstunden und Begründungen individueller Beiträge.

## What Changes

- Die Übernahme einer Portal-Kündigung (`POST /change-requests/:id/accept`) nimmt dieselbe Beitragssperre wie die Kündigung in der Verwaltung, beendet alle laufenden Gruppen und Beitragszuordnungen zum Austrittsdatum (`endWithMembership`) und hält fest, was beendet wurde (`member.termination_ended`). Die handgeschriebene Gruppenänderung entfällt. Das Zurücknehmen der Kündigung stellt danach genau den vorherigen Stand her.
- Die Anonymisierung leert `inventory_loan.note` und überschreibt `work_hour_entry.text`, `fee_assignment.override_reason` und die Gründe von Beitragspausen und -ermäßigungen (`fee_adjustment.reason`) mit „Anonymisiert“; Zeiträume und Beträge bleiben.
- Neu: Liste `ERASURE_FREE_TEXT` in `src/server/gdpr/service.ts` nennt jede Freitextspalte personenbezogener Tabellen und was die Löschung mit ihr macht; ein Test vergleicht sie mit dem Datenbankschema (Tabellen mit Personen- oder Mitgliedsbezug und Tabellen einen Fremdschlüssel weiter), damit eine neue Freitextspalte nicht unbemerkt bleibt.

Nicht enthalten: `allowance_payment.text` und `void_reason` bleiben vorerst stehen. Die Zahlung ist Steuerbeleg, und der Trigger `allowance_payment_guard` lässt keine Änderung zu; das Leeren braucht eine eigene Migration.

## Capabilities

### Modified Capabilities
- `member-portal`: Die bestätigte Austrittsanfrage beendet Gruppen und Beiträge wie die Kündigung in der Verwaltung.
- `gdpr`: Die Anonymisierung erfasst jede Freitextspalte personenbezogener Tabellen.

## Impact

Geändert: `src/server/routes/changes.ts`, `src/server/gdpr/service.ts`. Tests in `tests/portal.test.ts` und `tests/privacy.test.ts`. Keine Migration, keine neue Abhängigkeit, keine API-Änderung.
