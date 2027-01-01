## Context

Die Authentifizierungs- und Sitzungs-Timeouts lagen verteilt in verschiedenen Servermodulen als Konstanten. Für den Betrieb verschiedener Vereine und Self-Hosting-Umgebungen sollen diese Werte per Umgebungsvariable steuerbar sein, ohne dass Fehlkonfigurationen stillschweigend auf unsichere oder unerwartete Werte zurückfallen.

## Decisions

1. **Zentrale Konfiguration & Fail-Fast-Validierung (`intEnv` in `src/server/config.ts`):**
   Alle elf Timeout-Variablen werden über `readTimeouts` mit `intEnv` geparst. Leere oder nicht gesetzte Werte verwenden den jeweiligen Standardwert; nicht-ganzzahlige Werte oder Werte außerhalb der Grenzen werfen beim Start einen Fehler.

2. **Obergrenze für `SESSION_IDLE_HOURS` = 2160 h (90 Tage):**
   Der Standardwert für Admin-Sitzungen bleibt 8 Stunden. Als Obergrenze werden 2160 Stunden (90 Tage) statt eines ganzen Jahres (8760 h) festgelegt. 90 Tage sind ein im OAuth-/Refresh-Token-Umfeld üblicher Maximalwert für lange Sitzungen auf vertrauenswürdigen Geräten, ohne den Leerlauf-Timeout für Rollen mit Pflicht-TOTP faktisch komplett abzuschalten.

3. **Defaults nur an einer Stelle:**
   `deploy/compose.yml` reicht die Variablen als `${VAR:-}` durch. Da `intEnv` leere Strings wie ungesetzte Variablen behandelt, greifen immer die Defaults aus `src/server/config.ts`.

4. **Reset-Throttle entkoppelt:**
   In `src/server/routes/auth.ts` bleibt `RESET_COOLDOWN_MINUTES = 5` eine eigene benannte Konstante für den Mindestabstand zwischen zwei Passwort-Reset-Mails, unabhängig von `PASSWORD_RESET_MINUTES`.

## Risks / Trade-offs

- Sehr lange Werte für `SESSION_IDLE_HOURS` (bis 90 Tage) verlängern die Lebensdauer ungenutzter Admin-Sitzungen, wenn ein Betreiber sie explizit konfiguriert. Durch den Standard von 8 Stunden und die Deckelung auf 90 Tage bleibt das Risiko im Rahmen üblicher OAuth-Richtlinien.
