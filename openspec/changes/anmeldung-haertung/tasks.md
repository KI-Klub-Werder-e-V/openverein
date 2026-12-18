## 1. Sperre

- [x] 1.1 `/auth/login` und `/auth/login/totp`: Versuche während einer Sperre ändern weder Fehlerzähler noch Sperrende (Test in `tests/auth.test.ts`)
- [x] 1.2 Passkey-Anmeldung trotz Passwort-Sperre; die Sperre läuft weiter (Test in `tests/passkeys.test.ts`)
- [x] 1.3 Falsche Passwörter bei `/auth/totp/setup` und `/auth/passkeys/register/options` zählen wie ein falscher Step-up (Test in `tests/passkeys.test.ts`)

## 2. MFA des Identitätsanbieters

- [x] 2.1 `OIDC_TRUST_MFA_ISSUER` in `config.ts`; Start ohne sie bei `OIDC_TRUST_MFA=true` abgelehnt
- [x] 2.2 `oidcMfa` zählt nur Tokens dieses Issuers (Tests in `tests/oidc.test.ts`)
- [x] 2.3 `docs/operations.md` beschreibt die Einstellung

## 3. Passkeys

- [x] 3.1 Entfernen eines Passkeys beendet die anderen Sitzungen (Test in `tests/passkeys.test.ts`)

## 4. Nachprüfung (Codex)

- [x] 4.1 Provider-MFA zählt nur, wenn der Vereins-Issuer selbst (keine `.well-known`-Adresse) dem Betriebs-Issuer entspricht (Test in `tests/oidc.test.ts`)
- [x] 4.2 Migration `0136_end_oidc_mfa_sessions_issuer.sql`: Spalte `session.mfa_oidc_issuer`, bestehende Provider-MFA-Sitzungen enden; beim Start enden solche eines anderen Issuers (Test in `tests/oidc.test.ts`)
- [x] 4.3 Step-up und Passwort-Bestätigung während einer Sperre: 401 ohne Prüfen und Zählen (Test in `tests/passkeys.test.ts`)
