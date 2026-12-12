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
