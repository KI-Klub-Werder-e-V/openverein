# 8. Grenzen und Fehlermeldungen

Dieses Kapitel nennt jede feste Grenze von OpenVerein, die Meldung, die dann kommt, und was Du tun kannst. Die Meldungen stehen hier wörtlich, damit Du und ein KI-Assistent sie wiederfindet.

Über die API kommt jede Meldung im Format RFC 9457: `title` ist die erste Zeile, `detail` der Hinweis darunter.

## 8.1 Zu viele Anfragen

| Grenze | Meldung | Was tun |
|---|---|---|
| 600 Anfragen pro Minute und Adresse (Betrieb: `RATE_LIMIT_PER_MINUTE`, mindestens 60) | „Zu viele Anfragen.“ „Bitte warte noch … und versuch es dann noch einmal.“ | Warten. Die Antwort nennt die Zeit, der Header `retry-after` die Sekunden. Ein ganzes Büro hinter einer Adresse teilt sich die Grenze. |
| Agenten-Token: 120 Aufrufe pro Minute und 2000 pro Stunde | „Zu viele Anfragen mit diesem Token.“ „Wieder möglich in … Sekunden.“ | Warten, so lange `retry-after` sagt. Skripte sollten Aufrufe bündeln, zum Beispiel mit Sammelaktionen. |
| Anmeldung: 10 Versuche pro Minute | „Zu viele Anfragen.“ | Eine Minute warten. |
| Anmeldung: nach 5 falschen Passwörtern | Das Konto ist gesperrt, zuerst 1 Minute, mit jedem weiteren Fehlversuch doppelt so lange, höchstens 60 Minuten. | Warten. |
| Mitgliederportal: 10 falsche Codes pro Tag und E-Mail-Adresse | „Zu viele falsche Codes für diese Adresse.“ „Versuch es morgen wieder oder bitte den Verein um einen Code.“ | Am nächsten Tag neu versuchen oder den Verein fragen. |
| Aufnahmeformular: 60 Anträge pro Stunde | „Gerade gehen sehr viele Anträge ein.“ „Versuch es in einer Stunde noch einmal.“ | Eine Stunde warten. |
| Logo, Unterschrift, Profilfoto: 20 Uploads in 10 Minuten | „Zu viele Anfragen.“ | 10 Minuten warten. |

## 8.2 Dateien und Importe

| Grenze | Meldung | Was tun |
|---|---|---|
| Dokumente und Belege: höchstens 20 MB je Datei | „Request body is too large“ (413, die Meldung kommt auf Englisch) | Datei verkleinern, etwa als PDF mit geringerer Auflösung. |
| Auslage im Portal: höchstens 10 MB, nur PDF, JPG, PNG | Zu groß: „Request body is too large“ (413, die Meldung kommt auf Englisch). Falsche Art: „Bitte ein PDF oder ein Foto (JPG, PNG) hochladen.“ | Foto verkleinern oder als PDF speichern. |
| Profilfoto: höchstens 2 MB, JPG, PNG oder WebP | Zu groß: „Request body is too large“ (413, die Meldung kommt auf Englisch). Falsche Art: „Bitte ein Foto als JPG, PNG oder WebP hochladen.“ | Bild verkleinern oder neu speichern. |
| Logo: höchstens 2 MB, PNG, JPG oder WebP | Zu groß: „Das Logo ist größer als 2 MB.“ (über die API: „Request body is too large“ (413, die Meldung kommt auf Englisch)). Falsche Art: „Bitte das Logo als PNG, JPG oder WebP hochladen.“ | Bild verkleinern oder neu speichern. |
| Unterschrift: PNG oder JPG | „Bitte die Unterschrift als PNG oder JPG hochladen.“ | Als PNG speichern. |
| Kontoauszug (CAMT.053): höchstens 50 MB | „Die Datei ist größer als 50 MB.“ | Auszug für einen kürzeren Zeitraum exportieren. |
| Mitglieder-Import: höchstens 5 MB und 10.000 Zeilen | „Die Datei ist größer als 5 MB.“ oder „Höchstens 10000 Zeilen pro Import.“ | Datei teilen und nacheinander importieren. |
| Kontenplan-Import: höchstens 5 MB und 20.000 Zeilen | „Die Datei ist größer als 5 MB.“ oder „Höchstens 20000 Zeilen pro Import.“ | Datei teilen. |
| DATEV-Import: höchstens 5 MB und 20.000 Buchungen | „Die Datei ist größer als 5 MB.“ oder „Höchstens 20000 Buchungen pro Datei.“ | Buchungsstapel teilen. |
| Kalender-Import (ICS, CSV): höchstens 2 MB Text | Die Datei wird abgelehnt (400). | Datei teilen. |
| Gesamtexport: höchstens 500 MB an hochgeladenen Dateien (Betrieb: `FULL_EXPORT_MAX_MB`) | „Der Export ist für diese Version zu groß (über 500 MB an Dateien).“ | Betreuung der Installation fragen: Sie kann die Grenze erhöhen. |
| Gesamtexport: höchstens 65.535 Einträge im ZIP, alle Dateien und Tabellen zusammen | „Der Export ist für diese Version zu groß (über 65.535 Dateien).“ | Diese Grenze ist fest. Melde Dich bei der Betreuung der Installation. |

## 8.3 Ändern und Wiederholen

| Fall | Meldung | Was tun |
|---|---|---|
| `PATCH` ohne `If-Match` | „Für Änderungen fehlt der Header If-Match.“ (428) | Datensatz lesen und seinen ETag als `If-Match` mitschicken. Die Antwort nennt die aktuelle Version. |
| Jemand hat den Datensatz inzwischen geändert | „Jemand hat das inzwischen geändert.“ „Lade neu und mach Deine Änderung noch einmal.“ (412) | Neu laden, Änderung wiederholen. |
| Schreibende Anfrage ohne JSON | „Schreibende Anfragen brauchen einen JSON-Body (Content-Type: application/json).“ (415) | `Content-Type: application/json` setzen. |
| Sammelaktion für mehr als 100 Mitglieder | Keine Meldung: Die Antwort ist 202 mit einer Hintergrundaufgabe. | Den Stand unter `jobs` abfragen. |

## 8.4 Tokens und MCP

| Fall | Meldung | Was tun |
|---|---|---|
| Token abgelaufen oder widerrufen | „Das Token ist ungültig, abgelaufen oder widerrufen.“ (401) | Neues Token unter „Einstellungen → Agenten“ erstellen. |
| MCP-Token an der normalen API | „Dieses Token gilt nur für den MCP-Zugang (/mcp).“ (401) | Für Skripte ein eigenes Agenten-Token erstellen. |
| Token „Nur lesen“ will ändern | „Dieses Token darf nur lesen.“ (403) | Token mit „Lesen und ändern“ erstellen. |
| Token auf Bereiche beschränkt | „Dieses Token ist auf bestimmte Bereiche beschränkt.“ (403) | Token mit den nötigen Bereichen erstellen. |
| Eine MCP-Anfrage über 64 kB | Die Anfrage wird abgelehnt. | Große Importe über API oder `ov` schicken. |
| PDF über MCP größer als 5 MB | „Das PDF ist größer als 5 MB. Bitte im Browser oder per API/CLI öffnen.“ | Im Browser öffnen. |
| Mehr als 60 Werkzeuge für ein Token | Keine Meldung: Die KI bekommt drei Werkzeuge, `operationen_suchen`, `operation_beschreiben` und `operation_aufrufen`, statt der ganzen Liste. | Nichts. Wer weniger sehen soll, beschränkt das Token auf Bereiche. |
| Verwaltung ohne zweiten Faktor | „Dafür brauchst Du die Anmeldung mit zweitem Faktor.“ | Zweiten Faktor unter „Einstellungen → Sicherheit“ einrichten. |
