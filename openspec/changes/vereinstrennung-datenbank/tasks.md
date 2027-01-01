## 1. Umsetzung

- [ ] 1.1 `src/server/club.ts`: Bindung an einen Verein (`asClub`) und Betreiberarbeit (`asOperator`)
- [ ] 1.2 `src/server/db.ts`: Verbindung wechselt Rolle und Verein beim Ausleihen; ungebundener Zugriff bricht ab
- [ ] 1.3 `src/server/clubIsolation.ts`: Rolle und Regeln beim Start aus dem Schema
- [ ] 1.4 `src/server/app.ts`: Bindung jeder Anfrage an den Hostnamen, `config.allClubs` für die Betreiber-API
- [ ] 1.5 Hintergrundarbeit: Mailversand und Aufgaben je Verein, der Rest als Betreiberarbeit
- [ ] 1.6 Tests: jede Tabelle erfasst, Lesen und Schreiben über Vereine hinweg, bestehende Tests im Mehrvereinsbetrieb
- [ ] 1.7 `docs/operations.md`, ADR 0001, `docs/decisions.md`
