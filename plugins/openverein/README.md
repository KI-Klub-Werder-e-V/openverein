# OpenVerein für Claude

Dieses Plugin bringt Claude bei, in OpenVerein zu arbeiten: Mitglieder, Beiträge, Rechnungen, Termine, Dokumente und das Mitgliederportal. Die Verbindung zu Deinem Verein läuft über den OpenVerein-Connector (MCP mit OAuth). Du meldest Dich einmal im Browser an. Danach sieht und tut der Agent genau das, was Du in der Vereinsverwaltung oder im Mitgliederportal sehen und tun darfst, nie mehr.

- Verbinden: Füge den OpenVerein-Connector mit der Adresse Deines Vereins hinzu, z. B. `https://verein.example.org/mcp`, und melde Dich an. Jeder Verein betreibt seine eigene Instanz, darum gibt es keine feste Adresse.
- Claude Code ohne Connector: `/plugin install openverein --marketplace KI-Klub-Werder-e-V/openverein` installiert die Marketplace-Fassung, die nach der Adresse Deines Vereins fragt und die Verbindung selbst einrichtet. Mehr dazu: [Mit Claude Code verbinden](../../README.md#mit-claude-code-verbinden).

<a id="privacy"></a>

## Datenschutz

Das Plugin enthält keinen Code, der auf Deinem Rechner läuft, und speichert weder Daten noch Token in einer Datei. Die Verbindung zur Adresse Deines Vereins richtet der Connector ein, den Du selbst hinzufügst. Die OAuth-Anmeldung bewahrt Claude Code in seinem eigenen Speicher für Zugangsdaten auf. Alles, was der Agent liest oder ändert, geht nur an diese Instanz Deines Vereins. Der Verein betreibt sie und ist für die Daten verantwortlich (es gilt seine Datenschutzerklärung). Auf der Instanz wird jeder Lese- und Schreibzugriff des Agenten für die Person protokolliert, der der Zugang gehört. Sie kann den Zugriff jederzeit unter Einstellungen → Agenten widerrufen.

<a id="terms"></a>

## Nutzungsbedingungen

Das Plugin ist freie Software unter der [AGPL-3.0](../../LICENSE) und kostenlos. Es wird ohne Gewährleistung bereitgestellt, soweit das Gesetz das zulässt (siehe Lizenz). Das Plugin selbst betreibt keinen Dienst: Es verbindet Claude Code nur mit der Instanz, deren Adresse Du eingibst. Für die Nutzung dieser Instanz gelten die Regeln des Vereins, der sie betreibt. Die öffentliche Demo unter https://openverein.ki-klub-werder.de ist zum Ausprobieren gedacht; trag dort keine echten personenbezogenen Daten ein.

<a id="support"></a>

## Hilfe

Fehler meldest Du und Funktionen schlägst Du vor in den [Issues auf GitHub](https://github.com/KI-Klub-Werder-e-V/openverein/issues). Sicherheitslücken meldest Du bitte vertraulich über die [Sicherheitsrichtlinie](https://github.com/KI-Klub-Werder-e-V/openverein/security/policy). Fragen zu den Daten Deines Vereins beantwortet der Verein, der die Instanz betreibt.
