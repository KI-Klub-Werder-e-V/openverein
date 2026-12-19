## 1 Server

- [x] 1.1 zod-DTOs für Membership-, Finance- und Todos-Antwort in `src/shared/dashboard.ts`
- [x] 1.2 `GET /reports/dashboard/membership?months=24`: Zeitreihe (24 Monate), Altersstruktur und Abteilungsverteilung im Actor-Scope
- [x] 1.3 `GET /reports/dashboard/finance`: Beitrags-Soll, pflichtig/frei, Außenstände, Zahlart, Spenden, EÜR-Kurzblick — hinter `fees:read`
- [x] 1.4 `GET /reports/dashboard/todos`: Kachel-Zähler als `{key, label, count, href}`, je Kachel nur bei passendem Recht
- [x] 1.5 Beitragspflicht-Logik in `src/server/fees/liability.ts` ausgelagert und mit dem Mitgliederfilter geteilt

## 2 Shared und Web

- [x] 2.1 `OVERVIEW_SECTIONS` um `insights` (nach `figures`), `finance` und `todos` erweitert
- [x] 2.2 `src/web/components/Charts.tsx`: Inline-SVG `TrendLine`/`Donut` + HTML-`BarList` (dark mode, `aria-label`, Zahlen als Text)
- [x] 2.3 Abschnitte in `Overview.tsx`: `insights` (Entwicklung + Struktur) direkt unter „Mitglieder in Zahlen“, dazu `finance` und `todos`; Mitgliederansicht unverändert
- [x] 2.4 `finance` nur bei Beitragsrecht rendern; `todos`-Kacheln verlinken gefiltert; keine Dopplung der Zahlen aus „Mitglieder in Zahlen“

## 3 Tests

- [x] 3.1 Unit (`tests/dashboard.test.ts`): Aggregate korrekt; `finance` fehlt/403 ohne `fees:read`; Abteilungs-Scope; 24-Monats-Fenster
- [x] 3.2 e2e (`e2e/68-overview-dashboard.spec.ts`): Entwicklung+Struktur unter den Mitgliederzahlen; Übersicht-Kachel filtert die Liste

## 4 OpenSpec und Doku

- [x] 4.1 Spec-Delta mit `openspec validate vorstands-dashboard --strict` geprüft
- [ ] 4.2 Nach dem Merge Change archivieren (gemäß AGENTS.md)
