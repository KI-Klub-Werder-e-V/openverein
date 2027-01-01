## Why

Bisher waren die Laufzeiten und Leerlauf-Timeouts für Admin- und Portal-Sitzungen, Step-Up-Bestätigungen, OIDC-Flows, Einladungen, Passwort-Resets, Anmeldecodes, WebAuthn-Challenges und OAuth-Autorisierungscodes fest im Servercode verdrahtet. Betreiber können diese Werte dadurch nicht an die Sicherheits- und Komfortanforderungen ihres Vereins oder Hostings anpassen.

## What Changes

- Alle elf Auth-, Sitzungs-, Step-Up- und Token-Timeouts werden über Umgebungsvariablen in `src/server/config.ts` (`readTimeouts`) konfigurierbar gemacht, mit strikter Ganzzahl- und Bereichsprüfung (`intEnv`), die bei ungültigen Werten den Serverstart abbricht.
- `deploy/compose.yml` reicht alle elf Variablen ohne eigene Default-Werte (`${VAR:-}`) durch, sodass `src/server/config.ts` die einzige Quelle für Standardwerte bleibt.
- `src/server/routes/operator.ts` nutzt ebenfalls `config.inviteDays` statt eines eigenen `INVITE_DAYS = 7`.
- `src/server/routes/auth.ts` leitet die Step-Up-OpenAPI-Summaries aus `config.stepUpMinutes` ab und trennt die 5-Minuten-Sperrfrist zwischen zwei Passwort-Reset-Anforderungen als eigene Konstante `RESET_COOLDOWN_MINUTES`.
- `.env.example` und `docs/operations.md` dokumentieren alle neuen Variablen samt Defaults und erlaubten Bereichen.

Ausdrücklich **nicht** Teil dieses Changes (interne Schutz- und Drosselungs-Konstanten, keine Auth-Timeouts für Benutzer:innen):
- `TOKEN_TTL_MS` (24 h) in `src/server/routes/applications.ts` (Anti-Bot-Formular-Token für öffentliche Mitgliedsanträge)
- der 5-Minuten-Schreibthrottle für `last_used_at` in `src/server/auth/session.ts` und `src/server/agents/tokens.ts`
- die 24-Stunden-Gültigkeit von Portal-Einmalcodes, die Mitarbeitende für Mitglieder ausstellen (`src/server/routes/portal.ts`, `issuedBy !== null`)

## Capabilities

### Modified Capabilities
- `auth`: Konfigurierbare Timeouts für Admin- und Portal-Sitzungen, Step-Up (inkl. OIDC-Frische), Einladungen, Passwort-Reset, Portal-Einmalcodes, WebAuthn-Challenges, Login-Tickets, OIDC-Flows und OAuth-Codes.

## Impact

- `src/server/config.ts`, `src/server/auth/config.test.ts`
- `src/server/auth/session.ts`, `src/server/auth/webauthn.ts`, `src/server/agents/oauth.ts`, `src/server/policy.ts`
- `src/server/routes/access.ts`, `src/server/routes/auth.ts`, `src/server/routes/oidc.ts`, `src/server/routes/operator.ts`, `src/server/routes/portal.ts`
- `.env.example`, `deploy/compose.yml`, `docs/operations.md`
- Keine Datenbankmigration, keine API-Änderung außer dynamischer OpenAPI-Summary-Texte.
