## Entscheidungen

- **Schreibweise im Text:** `{{#wenn name}}`, `{{#sonst}}`, `{{/wenn}}`. Der Platzhalter-Ersatz (`fill`) lässt diese Marken unverändert, weil sein Muster `#` und `/` nicht kennt. Die Auswertung läuft erst beim Versand pro Empfänger:in.
- **Keine Verschachtelung:** Eine Ebene reicht für die genannten Fälle. Die Prüfung bleibt einfach und die Fehlermeldung klar.
- **Formatierte Texte:** Eine Marke steht in einem eigenen Absatz oder in einer eigenen Zeile (mit Zeilenumbruch). Dann bleibt beim Weglassen keine Leerzeile. Jeder Zweig muss Tags ausgeglichen halten, sonst lehnt das Speichern ab.
- **Auswertung nach E-Mail-Adresse:** Das ist derselbe Weg wie bei der Portal-Anmeldung (`portalUser`). Bei Haushalten zählt nur die Person, die die Mail bekommt.
- **Ohne bekannte Mitgliedschaft** (Einladung, Anmeldecode, fremde Adresse) gilt jede Bedingung als nicht erfüllt. So greift der Sonst-Zweig.
- **Betreff ohne Bedingungen:** Der Betreff ist eine Zeile und wird in Listen angezeigt. Ein Block dort wäre schwer zu prüfen.
