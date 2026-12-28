## MODIFIED Requirements

### Requirement: Portaleinstellungen
Das System MUSS (SHALL) Gruppenverbote vor Gruppenfreigaben und danach die Vereinseinstellung berücksichtigen. Fehlt diese, gilt der Standard. Profilpflege, Mitgliederverzeichnis und Agenten-Tokens sind standardmäßig aus. Ohne Profilart bleibt die Profilpflege auch bei Gruppenfreigabe gesperrt. Die API MUSS Anfragen für abgeschaltete Funktionen ablehnen.

#### Scenario: Kündigung abgeschaltet, durch eine Gruppe erlaubt
- **WHEN** der Verein die Kündigung abschaltet und das Mitglied in einer Gruppe ist, die sie erlaubt
- **THEN** kann das Mitglied im Portal kündigen

#### Scenario: Bankänderung durch eine Gruppe verboten
- **WHEN** die Gruppe eines Mitglieds Bankänderungen verbietet
- **THEN** wird ein IBAN-Änderungsantrag aus dem Portal mit 403 abgelehnt

#### Scenario: Agenten-Tokens sind standardmäßig aus
- **WHEN** der Verein nichts einstellt und ein Mitglied im Portal ein Agenten-Token anlegen will
- **THEN** wird es mit 403 abgelehnt, bis der Verein die Agenten-Tokens einschaltet

#### Scenario: Bestehende Agenten-Tokens bleiben widerrufbar
- **WHEN** der Verein die Agenten-Tokens abschaltet und ein Mitglied noch ein gültiges Token hat
- **THEN** sieht das Mitglied seine Tokens weiter im Portal und kann sie widerrufen, nur neue Tokens werden mit 403 abgelehnt

#### Scenario: Alte Einstellung „Eigene Daten ändern“ hält die Profilseite aus
- **WHEN** ein Verein „Eigene Daten ändern“ abgeschaltet hatte, bevor es „Profil pflegen“ gab, und „Profil pflegen“ nie gespeichert hat
- **THEN** bleibt die Profilseite aus, bis der Verein „Profil pflegen“ selbst einstellt

#### Scenario: Profilseite getrennt von „Eigene Daten ändern“
- **WHEN** der Verein „Profil pflegen“ abschaltet, „Eigene Daten ändern“ aber anlässt
- **THEN** lehnt das Portal den Profilzugriff mit 403 ab, während Datenänderungen weiter möglich sind

#### Scenario: Dokumente-Reiter nur mit Inhalt
- **WHEN** der Verein keine Dateien mit Mitgliedern teilt und das Mitglied keine eigenen Zuwendungsbestätigungen hat
- **THEN** blendet das Portal den Reiter „Dokumente“ aus

#### Scenario: Zuwendungsbestätigung hält den Reiter
- **WHEN** „Dokumente“ abgeschaltet ist, das Mitglied aber eine eigene Zuwendungsbestätigung hat
- **THEN** bleibt der Reiter „Dokumente“ sichtbar und zeigt die Bestätigung, während geteilte Vereinsdateien verborgen bleiben

#### Scenario: Keine Profilart
- **WHEN** der Verein keine Profilart hat
- **THEN** ist die Option ausgeschaltet und gesperrt, ein Hinweis verweist auf die Profileinstellungen und auch eine Gruppenfreigabe gewährt keinen Zugriff

#### Scenario: Erste Profilart
- **WHEN** die erste Profilart gespeichert wird
- **THEN** verschwindet der Hinweis und die Option wird auswählbar und bleibt ausgeschaltet

#### Scenario: Letzte Profilart entfernt
- **WHEN** die letzte Profilart entfernt wird
- **THEN** wird die Portaloption im selben Vorgang deaktiviert

#### Scenario: Bestehender Verein
- **WHEN** ein Verein ohne Profilart aktualisiert wird
- **THEN** wird eine bisher explizite oder implizite Freigabe deaktiviert

#### Scenario: Mitgliederverzeichnis ohne Profilpflege
- **WHEN** ein Verein ohne Profilarten das Verzeichnis aktiviert hat
- **THEN** bleibt es nutzbar und Mitglieder können ihren eigenen Eintrag direkt im Verzeichnis ausblenden und wieder zulassen
- **AND** verborgene Profile, Gruppenverbote und der Schutz Minderjähriger gelten weiterhin

#### Scenario: Einzelne Portaloption ändern
- **WHEN** der Verein nur eine Portaloption speichert
- **THEN** behalten alle übrigen Optionen ihren bisherigen Wert

#### Scenario: Eintrag bereits ausgeschlossen
- **WHEN** ein Mitglied wegen eines Gruppenverbots, Minderjährigkeit oder fehlenden Geburtsdatums vom Eintrag ausgeschlossen ist
- **THEN** bietet das Portal keinen Schalter für diesen Eintrag an und lehnt Änderungen der Sichtbarkeit ab

#### Scenario: Verborgenes Profil
- **WHEN** das verborgene Profil einen ansonsten möglichen Eintrag verhindert
- **THEN** erklärt das Verzeichnis den Grund und zeigt den Schalter erst wieder, wenn das Profil sichtbar ist
