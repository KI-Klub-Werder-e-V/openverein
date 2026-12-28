## 1. Umsetzung
- [x] 1.1 Handler `setUnauthorizedHandler` in `api()` (nur `unauthorized`, nicht `/auth/me`)
- [x] 1.2 `AdminApp`: abmelden und Zwischenspeicher leeren; Rückfall `ToSignIn` gibt die Adresse mit
- [x] 1.3 `returnTo.ts`: sichere Rückkehradresse; `AfterSignIn` und Hinweis auf der Anmeldeseite
- [x] 1.4 Tests: Einheit (`returnTo.test.ts`, `unauthorized.test.ts`) und e2e (`88-session-expiry.spec.ts`, auch veraltetes „wer bin ich?“ und Link ohne Anmeldung)

## 2. Prüfung
- [x] 2.1 typecheck, lint, docs:check, voller Testlauf, `openspec validate --strict`, voller Playwright-Lauf
