## Why

Eine Prüfung der Anmeldung hat vier Lücken gefunden. Jeder Versuch während einer Sperre verlängerte sie, sodass jemand ein fremdes Konto auf Dauer sperren konnte, und die Sperre hielt auch die Passkey-Anmeldung der Inhaber:in auf. Mit `OIDC_TRUST_MFA=true` konnte ein Admin des Vereins die Anmeldung auf einen eigenen Anbieter umstellen und sich als jeder andere Zugang ohne dessen zweiten Faktor anmelden. Wer einen Passkey entfernte, ließ die damit geöffneten Sitzungen weiterlaufen. Falsche Passwörter bei der Einrichtung des ersten zweiten Faktors zählten nicht zur Sperre.

## What Changes

- `/auth/login` und `/auth/login/totp`: Ein Versuch während einer Sperre antwortet mit 401 und ändert weder den Fehlerzähler noch das Ende der Sperre.
- Eine geprüfte Passkey-Anmeldung gilt auch während einer Passwort-Sperre (ein Passkey lässt sich nicht erraten). Die laufende Sperre bleibt dabei bestehen.
- Neue Betriebseinstellung `OIDC_TRUST_MFA_ISSUER`: Nur die MFA aus ID-Tokens dieses Issuers zählt. `OIDC_TRUST_MFA=true` ohne sie hält den Serverstart mit einer klaren Meldung an.
- `DELETE /auth/passkeys/:id` beendet in derselben Transaktion alle anderen Sitzungen des Zugangs.
- Falsche Passwörter bei `/auth/totp/setup` und `/auth/passkeys/register/options` zählen wie ein falscher Step-up-Code; der fünfte sperrt das Konto und beendet die Sitzung.

## Capabilities

### Modified Capabilities
- `auth`: Sperre, MFA des Identitätsanbieters, Passkeys.

## Impact

Geändert: `src/server/routes/auth.ts`, `src/server/routes/oidc.ts`, `src/server/config.ts`, `src/server/auth/session.ts`, `src/server/db.ts`, `src/server/index.ts`, `docs/operations.md`, Tests in `tests/auth.test.ts`, `tests/passkeys.test.ts`, `tests/oidc.test.ts`. Migration `0136_end_oidc_mfa_sessions_issuer.sql` (Spalte `session.mfa_oidc_issuer`, bestehende Provider-MFA-Sitzungen enden). Keine neue Abhängigkeit. Betriebe mit `OIDC_TRUST_MFA=true` müssen vor dem Update `OIDC_TRUST_MFA_ISSUER` setzen.
