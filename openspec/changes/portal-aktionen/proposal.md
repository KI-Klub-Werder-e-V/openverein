## Why

Einige Portalbereiche erscheinen bisher ohne Schalter: Dokumente, Auslagen und die Agenten-Tokens sind immer sichtbar, und die Profilseite hängt am selben Schalter wie „Eigene Daten ändern". Vereine wollen das steuern — nicht jeder zeigt allen Mitgliedern die Auslagen, und einen Zugang für KI-Agenten will kaum ein Verein ungefragt offen haben.

## What Changes

- Vier neue Portalfunktionen unter Einstellungen → Portal, mit Gruppen-Override wie die bestehenden: **Profil pflegen** (getrennt von „Eigene Daten ändern"), **Dokumente ansehen**, **Auslagen einreichen**, **Agenten-Tokens**.
- Standardwerte: alles an, nur **Agenten-Tokens aus** (Portalzugang für KI-Agenten ist bis zur Freigabe zu).
- Der Server erzwingt die Schalter, nicht nur die UI: Auslagen-Upload/-Einreichen und das Verwalten von Agenten-Tokens (inkl. OAuth-Zustimmung) antworten mit 403, geteilte Dokumente und die Profilseite ebenso; Listen werden gefiltert.
- Der Reiter **Dokumente** erscheint nur, wenn es etwas zu zeigen gibt: geteilte Vereinsdateien (bei eingeschaltetem Schalter) oder eigene Zuwendungsbestätigungen des Mitglieds. Die Zuwendungsbestätigung (ein Steuerbeleg) bleibt unabhängig vom Schalter erreichbar.
- Der Werbetext der Agenten-Seite nennt statt „Termine" (im Portal nicht verfügbar) „Dokumente".

## Capabilities

### Modified Capabilities

- `portal`: die Portaleinstellungen um die vier neuen Funktionen und ihre Standardwerte erweitert; serverseitige Durchsetzung und die inhaltsabhängige Sichtbarkeit des Dokumente-Reiters.

## Impact

Keine Migration: neue Schalter fallen bei bestehenden Vereinen auf ihren Standard zurück (`organization.portal_features` bleibt unberührt). Bestehende Freigaben wirken unverändert. `/portal/me` liefert zusätzlich ein `documents`-Flag für die Reiter-Sichtbarkeit.
