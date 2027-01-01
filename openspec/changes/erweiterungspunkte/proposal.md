## Warum

Der KI Klub Werder will OpenVerein auch gehostet anbieten, mit Anmeldung, Testphase und Abrechnung. Dieser Teil gehört nicht in die freie App: Wer OpenVerein selbst betreibt, braucht ihn nicht. Er liegt deshalb in einem eigenen Ableger unter `src/cloud`.

Ohne feste Anschlussstellen müsste der Ableger gemeinsame Dateien ändern, und jede neue Version von OpenVerein gäbe dort Konflikte. Das Schwesterprodukt OpenFriedhof löst das mit wenigen Erweiterungspunkten. OpenVerein übernimmt sie, soweit der Ableger sie braucht.

## Was sich ändert

- `src/server/extensions.ts` lädt beim Start `src/cloud/server/index.ts`, wenn es die Datei gibt. Der Ableger kann ein Fastify-Plugin, stündliche Arbeit, eigene Migrationen, eine Prüfung der Konfiguration sowie Grenzen anmelden.
- `src/server/limits.ts` fragt Erweiterungen an zwei Stellen: vor jedem Hochladen einer Datei (`assertCanAdd`) und vor jeder schreibenden API-Anfrage (`writeGuard`).
- `src/web/extensions.ts` bindet `src/cloud/web/index.ts` beim Bauen ein, wenn es die Datei gibt: eigene Seiten, Einträge im Menü und Hinweise über der Seite.
- Das Docker-Image enthält `src/cloud` und `src/cloud.*`, wenn es sie gibt.

## Bewusst nicht

- Keine eigenen Aufgabenarten für die Hintergrund-Jobs, keine ausblendbaren Einstellungen und kein Sammelplatz für Übersetzungen: Der Ableger braucht sie nicht, und OpenVerein ist einsprachig.
- Keine Plugins zum Nachladen im Betrieb. Die Anschlussstellen sind für Code, der mitgebaut wird.
- Kein Zählen von Mitgliedern, Zugängen oder Exporten. Begrenzen lässt sich nur der Speicher für hochgeladene Dateien.
- Dateien, die OpenVerein selbst erzeugt (Eigenbeleg, unterschriebenes Mandat, Gesamtexport), und die Unterschrift im Aufnahmeantrag fragen nicht nach. Ein voller Speicher darf keinen Beitritt und keinen Export verhindern.

## Folgen

- Ohne `src/cloud` verhält sich OpenVerein wie vorher.
- Wer eine neue Route zum Hochladen baut, ruft davor `assertCanAdd` auf.
