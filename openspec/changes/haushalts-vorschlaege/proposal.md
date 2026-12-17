## Why

Wunsch #201: Haushalte müssen bisher von Hand erkannt werden. Gerade nach dem Umzug von einer anderen Vereinssoftware ist das mühsam, obwohl die Zusammengehörigkeit oft schon in den Daten steht: Zahlen mehrere Mitglieder per Lastschrift von demselben Konto, ist das meist eine Familie.

Der Wunsch nennt als zweites Merkmal die gleiche Mandatsreferenz. Das ist in OpenVerein nicht möglich: `sepa_mandate` hat `unique (organization_id, reference)`, jedes Mandat trägt also seine eigene Referenz. Gemeint ist vermutlich Fremdsoftware, die die Zahler-ID als Referenz führt. Bleibt die geteilte IBAN.

## What Changes

- `GET /api/v1/households/suggestions` liefert Gruppen von Mitgliedern, deren aktive Mandate dieselbe IBAN haben.
- Lautet auf das Konto schon ein Haushalt, werden die fehlenden Mitglieder dort nachgetragen statt in einen zweiten daneben. Führen die Mitglieder eines Kontos in zwei Haushalte, schweigt der Vorschlag.
- Gruppen, keine Paare: Eine vierköpfige Familie ist ein Vorschlag mit vier Mitgliedern, nicht sechs Paare.
- `POST /api/v1/households/suggestions/dismiss` merkt „kein gemeinsamer Haushalt“ je Mitglieder-Menge, damit ein abgelehnter Vorschlag nicht wiederkommt. Nicht je IBAN: Zieht später ein Geschwisterkind nach, ist das eine andere Gruppe und darf wieder gefragt werden.
- Haushalte-Seite: Abschnitt „Mögliche Haushalte“ mit den gefundenen Gruppen, je Gruppe „Zusammenfassen“ (zahlende Person vorbelegt mit dem Kontoinhaber) oder „Nicht zusammen“.
- Zugeordnet wird nie von selbst — ein Konto können sich auch Leute teilen, die keine Familie sind.

## Capabilities

### Modified Capabilities
- `members`: Haushalte (Vorschläge aus geteilten Bankverbindungen).

## Impact

- Neue Tabelle `household_suggestion_dismissal`.
- Die Suche verlangt dieselben Rechte wie die IBAN in Listen (`seesIban`): SEPA-Leserecht für den ganzen Verein, IBAN nicht gesperrt, zweiter Faktor eingerichtet. Schon die Treffer würden sonst verraten, wer von welchem Konto zahlt.
