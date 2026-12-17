## 1. Tests

- [x] 1.1 `tests/ovctl.test.ts`: `ovctl backup` gegen einen `docker`-Ersatz im PATH: Aufräumen in einem Ordner mit Leerzeichen, scheiternder Dump hinterlässt nichts, `doctor` übergeht `.partial`

## 2. ovctl

- [x] 2.1 Sicherung in `openverein-<Zeitstempel>.partial`, Umbenennen erst nach `SHA256SUMS`; die Aufräumroutine beim Beenden entfernt den halben Ordner
- [x] 2.2 Aufräumen, `doctor` und `update` sehen nur fertige Namen; Aufräumen mit `xargs -r -d '\n'`

## 3. Entwicklung

- [x] 3.1 `docker-compose.yml`: `DATA_KEY` mit dem Entwicklungsschlüssel als Vorgabe für den Dienst `app`
