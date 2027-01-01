## 1. Umsetzung

- [ ] 1.1 Gemeinsame Teile aus `tenantPurge.ts` (Tabellen eines Vereins, Löschen, Fremdschlüsselprüfung) und `gdpr/service.ts` (Löschprotokoll lesen, Löschung wiederholen) herausgelöst
- [ ] 1.2 Migration: `operator_event.action` erlaubt `tenant.restored`
- [ ] 1.3 `src/server/restoreClub.ts` und `restoreClub-cli.ts`
- [ ] 1.4 `ovctl restore-club`

## 2. Prüfung und Doku

- [ ] 2.1 Vitest mit zwei Vereinen: Rückkehr, Nachbarverein, Löschungen, Ablehnungen, Zurückrollen
- [ ] 2.2 Szenario in `scripts/ovctl-roundtrip.sh`
- [ ] 2.3 `docs/operations.md` und die Befehlstabelle der Anleitung
