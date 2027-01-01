## 1. Konfiguration & Validierung
- [x] `readTimeouts` und `intEnv` in `src/server/config.ts` für alle elf Timeout-Variablen umsetzen (`SESSION_IDLE_HOURS` max. `2160` h / 90 Tage)
- [x] Tabellengetriebene Unit-Tests für Defaults, Grenzen und ungültige Werte in `src/server/auth/config.test.ts` ergänzen

## 2. Server-Integration
- [x] Alle betroffenen Module (`session.ts`, `webauthn.ts`, `oauth.ts`, `policy.ts`, `access.ts`, `operator.ts`, `auth.ts`, `oidc.ts`, `portal.ts`) auf `config.*` umstellen
- [x] Step-Up-OpenAPI-Summaries und `RESET_COOLDOWN_MINUTES` in `src/server/routes/auth.ts` aktualisieren

## 3. Deployment & Dokumentation
- [x] `.env.example`, `deploy/compose.yml` (`${VAR:-}`) und `docs/operations.md` aktualisieren
- [x] OpenSpec-Delta (`specs/auth/spec.md`) nachreichen und nach dem Merge archivieren
