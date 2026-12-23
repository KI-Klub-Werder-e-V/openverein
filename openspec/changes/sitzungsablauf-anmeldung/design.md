## Context

`useMe` hält die angemeldete Person 60 Sekunden im Zwischenspeicher. Läuft die Sitzung in der Zeit ab, bleibt die Oberfläche montiert, und die Seite zeigt den 401-Text. Der Wechsel zur Anmeldung geschieht nur, wenn `me` leer ist (`AdminApp`).

## Decisions

- **Ein Handler wie beim Step-up.** `api()` ruft einen registrierbaren Handler (`setUnauthorizedHandler`), wenn die Antwort 401 mit Problemtyp `unauthorized` ist. `AdminApp` registriert ihn. Falsche Zugangsdaten (`invalid-credentials`), abgelaufene Tickets und Codes haben andere Typen und lösen nichts aus. Die stille Abfrage `/auth/me` ist ausgenommen.
- **Nur, wenn jemand angemeldet war.** Der Handler tut nichts, wenn `me` schon leer ist. So reicht der erste von mehreren gleichzeitig fehlschlagenden Aufrufen.
- **Der Wechsel steckt im Rückfall für „nicht angemeldet“, nicht im Handler.** Nach 60 Sekunden gilt die Abfrage „wer bin ich?“ als veraltet. Öffnet eine Seite sie neu, erfährt sie vom Ablauf oft vor dem Handler und setzt `me` selbst auf leer. Der Handler und diese Abfrage führen deshalb beide zum selben Rückfall (`ToSignIn` in `App.tsx`), der die Adresse mitgibt. Das deckt auch Neuladen und Links in die Anwendung ab.
- **Zwischenspeicher leeren.** Außer `me` werden alle Abfragen entfernt, damit die nächste Person an diesem Bildschirm nichts aus der alten Sitzung sieht.
- **Rückkehr in der Adresse, ohne Frist.** `?zurueck=` trägt den Pfad mit Query. Das ist nicht das zehnminütige `weiter` der Agenten-Zustimmung (`rememberReturn`), das bleibt unverändert. `AfterSignIn` nimmt erst eine ausstehende Zustimmung, dann `zurueck`, sonst die Übersicht.
- **Bewusstes Abmelden gibt keine Adresse mit.** „Abmelden“ setzt eine Markierung (`signOutOnPurpose`), solange gibt der Rückfall keine `zurueck`-Adresse mit. Sie wird gelöscht, sobald wieder jemand angemeldet ist. Ohne sie landete man nach Abmelden und erneutem Anmelden auf der alten Seite statt in der Übersicht (der bestehende Test `00-skeleton` hat das aufgedeckt).
- **Offene Weiterleitung ausschließen.** `safeReturnPath` lässt nur interne Pfade zu und wird beim Lesen und beim Schreiben benutzt.
- **Der zweite Faktor bleibt getrennt.** `step-up-required` (403) öffnet weiter den Dialog „Kurz bestätigen“ und ist kein Sitzungsablauf.

## Risks

- Ungespeicherte Eingaben der offenen Seite gehen beim Wechsel verloren. Das ist abgesprochen; der Wechsel ist ein bewusster Preis für die Sackgasse davor.
- Wer ohne Sitzung eine interne Seite öffnet, bekommt `zurueck` ebenfalls. Der Hinweistext ist deshalb neutral („Bitte melde Dich an. …“) und behauptet keinen Ablauf.
- Wer sich über das Vereins-Konto (OIDC) anmeldet, kommt über den Identitätsanbieter zur Anmeldeseite zurück, ohne `zurueck`, und landet in der Übersicht.
