# 9. Werkzeuge: alle Operationen für API und MCP

Dieses Kapitel listet alle 419 Operationen, die ein KI-Assistent über den MCP-Server aufrufen kann. Jede ist ein Aufruf der API unter `/api/v1` mit denselben Rechten. Es wird mit `npm run docs` aus dem Code erzeugt. Nicht von Hand ändern.

- Ein Token sieht nur die Operationen, die seine Person darf. Ein Mitglieder-Token sieht nur das Mitgliederportal.
- „Ändert“ heißt: Die Operation schreibt Daten. Ein Token mit „Nur lesen“ sieht sie nicht.
- `body` ist der JSON-Body. Bei `PATCH` gehört `ifMatch` dazu, bei Geld-Aktionen `idempotencyKey` (Kapitel 7.5).
- Eingaben und Antworten im Einzelnen stehen in der API-Referenz unter `/api/docs` Deiner Installation.

## 9.1 System (`system`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getSystemVersion` | `GET /system/version` | Installierte Version und letztes Update |  |  |
| `getSystemLatestRelease` | `GET /system/latest-release` | Neueste veröffentlichte Version bei GitHub nachsehen |  |  |
| `getOverview` | `GET /overview` | Kennzahlen für die Startseite (nur mit Leserecht auf Mitglieder) |  |  |
| `getOverviewCounts` | `GET /overview/counts` | Wartende Arbeit für Übersicht und Navigation; null, wo der Zugang das Modul nicht für den ganzen Verein lesen darf |  |  |
| `getExportsFull` | `GET /exports/full` | Gesamtexporte der letzten 7 Tage |  |  |
| `postExportsFull` | `POST /exports/full` | Gesamtexport starten (Hintergrundaufgabe): alle Daten des Vereins als ZIP (JSON-Lines, CSV, Dateien, manifest.json mit SHA-256); danach 7 Tage abrufbar | ja | `body` |
| `postExportsFullIdLink` | `POST /exports/full/{id}/link` | Download-Link für einen Gesamtexport (nach frischem zweiten Faktor, 60 Sekunden gültig) | ja | `id`, `body` |
| `getExportsFullId` | `GET /exports/full/{id}` | Gesamtexport herunterladen, nur über einen frischen Download-Link (jeder Abruf wird protokolliert) |  | `exp`, `sig`, `id` |
| `getJobs` | `GET /jobs` | Eigene Hintergrundaufgaben: laufende und die der letzten 24 Stunden |  |  |
| `getJobsId` | `GET /jobs/{id}` | Eine Hintergrundaufgabe |  | `id` |
| `getReportsDashboardMembership` | `GET /reports/dashboard/membership` | Übersicht: Mitgliederentwicklung, Alters- und Abteilungsstruktur (im Sicht-Scope) |  |  |
| `getReportsDashboardFinance` | `GET /reports/dashboard/finance` | Übersicht: Beitrags-Soll, Beitragspflicht, Außenstände, Zahlart, Spenden, EÜR-Kurzblick (nur mit Beitragsrecht) |  |  |
| `getReportsDashboardTodos` | `GET /reports/dashboard/todos` | Übersicht: Aufgaben-Kacheln (offene Anträge, säumige Beiträge, fehlende Mandate, ohne E-Mail) |  |  |
| `getWebhooks` | `GET /webhooks` | Webhooks mit Zustellstatistik |  |  |
| `postWebhooks` | `POST /webhooks` | Webhook anlegen; das Signatur-Geheimnis wird nur jetzt angezeigt. Nutzlast: id, event, entityType, entityId, occurredAt (Details über die API); Kopfzeilen X-OpenVerein-Signature (sha256=HMAC des Zeitstempels, Punkt und Body), X-OpenVerein-Timestamp | ja | `body` |
| `patchWebhooksId` | `PATCH /webhooks/{id}` | Webhook ein- oder ausschalten, Themen ändern | ja | `id`, `body` |
| `deleteWebhooksId` | `DELETE /webhooks/{id}` | Webhook löschen (mit seinen Zustellungen) | ja | `id` |
| `getWebhooksIdDeliveries` | `GET /webhooks/{id}/deliveries` | Letzte 50 Zustellungen eines Webhooks |  | `id` |
| `postWebhooksIdTest` | `POST /webhooks/{id}/test` | Testereignis „webhook.test“ in die Warteschlange stellen | ja | `id`, `body` |

## 9.2 Anmeldung (`auth`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getAuthMe` | `GET /auth/me` | Das angemeldete Konto mit seinen effektiven Rechten |  |  |
| `getSettingsOidc` | `GET /settings/oidc` | Einstellungen der Anmeldung über das Vereins-Konto (ohne Geheimnis) |  |  |
| `putSettingsOidc` | `PUT /settings/oidc` | Anmeldung über das Vereins-Konto einrichten (Issuer, Client-ID, Client-Secret) | ja | `body` |

## 9.3 Verein (`organization`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getOrganization` | `GET /organization` | Stammdaten des Vereins (ETag für If-Match); braucht settings:read |  |  |
| `patchOrganization` | `PATCH /organization` | Stammdaten des Vereins ändern | ja | `body` |
| `postOrganizationSignature` | `POST /organization/signature` | Unterschrift des Vorstands hinterlegen (PNG oder JPG; erscheint auf Schreiben des Vereins) | ja |  |
| `deleteOrganizationSignature` | `DELETE /organization/signature` | Hinterlegte Unterschrift entfernen | ja |  |
| `getOrganizationSignature` | `GET /organization/signature` | Die hinterlegte Unterschrift als Bild (nur für Angemeldete mit settings:read) |  |  |
| `putOrganizationSignatureSigner` | `PUT /organization/signature/signer` | Name der Person, der die hinterlegte Unterschrift gehört; er steht auf Bestätigungen neben ihr | ja | `body` |
| `getOrganizationSampleInvoicePdf` | `GET /organization/sample-invoice.pdf` | Muster-Rechnung (PDF) mit Briefkopf, Logo und Standardtexten — ohne Nummernverbrauch |  |  |
| `getOrganizationSampleDunningPdf` | `GET /organization/sample-dunning.pdf` | Muster-Mahnung (PDF) für eine Mahnstufe — ohne echte Mahnung |  |  |
| `getOrganizationSampleMandatePdf` | `GET /organization/sample-mandate.pdf` | Muster-SEPA-Lastschriftmandat (PDF) mit Briefkopf, Logo und Gläubiger-ID |  |  |
| `putProfileTypes` | `PUT /profile-types` | Profilarten festlegen; eine entfernte Art nimmt ihre Profile aus der Öffentlichkeit | ja | `body` |

## 9.4 Öffentlich (`public`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPublicBranding` | `GET /public/branding` | Name, Portalname, Farben und Logo des Vereins (für die Anmeldeseiten) |  |  |
| `getPublicPortalWebmanifest` | `GET /public/portal.webmanifest` | Manifest des Mitgliederportals (Name und Farbe des Vereins) |  |  |
| `getPublicProfiles` | `GET /public/profiles` | Öffentliche Profile des Vereins (für die Website; nur freigegebene) |  |  |
| `getPublicProfilesIdPhoto` | `GET /public/profiles/{id}/photo` | Foto eines öffentlichen Profils (nur mit Einwilligung „Fotos“) |  | `id` |

## 9.5 Mitglieder (`members`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getMembers` | `GET /members` | Mitglieder suchen und filtern (ehemalige standardmäßig ausgeblendet) |  |  |
| `postMembers` | `POST /members` | Mitglied anlegen (Person und Mitgliedschaft) | ja | `body` |
| `getMembersIds` | `GET /members/ids` | Alle Treffer eines Filters auswählen: IDs (höchstens 5.000) und die ersten fünf Namen zur Bestätigung |  |  |
| `getMembersExportCsv` | `GET /members/export.csv` | Gefilterte Mitgliederliste als CSV (UTF-8, Semikolon). Mit columns nur diese Spalten in dieser Reihenfolge (Name immer); Spalten ohne Recht fehlen |  |  |
| `getMembersExportPdf` | `GET /members/export.pdf` | Gefilterte Mitgliederliste als PDF zum Drucken (gesperrte Felder fehlen) |  |  |
| `getMembersExportVcf` | `GET /members/export.vcf` | Gefilterte Mitglieder als vCard 4.0 (eine Datei, gesperrte Felder fehlen) |  |  |
| `getMembersExitProposal` | `GET /members/exit-proposal` | Austrittsdatum nach der Kündigungsregel des Vereins vorschlagen |  | `noticeDate` |
| `getMembersIdCertificatePdf` | `GET /members/{id}/certificate.pdf` | Mitgliedsbescheinigung als PDF (Stand heute) |  | `id` |
| `getMembersId` | `GET /members/{id}` | Mitglied mit Gruppenverlauf und Zeitleiste (ETag für If-Match) |  | `id` |
| `patchMembersId` | `PATCH /members/{id}` | Stammdaten ändern (der Status ändert sich nur über die Aktionen) | ja | `id`, `body` |
| `getMembersIdTerminationPreview` | `GET /members/{id}/termination-preview` | Vor dem Speichern einer Kündigung: Austrittstermine nach Satzung und Kulanz, Gründe und was am Austrittsdatum endet |  | `noticeDate`, `id` |
| `postMembersIdResign` | `POST /members/{id}/resign` | Kündigung erfassen: Eingang, Austrittsdatum, Grund; beendet die gewählten Gruppen und Beiträge zum Austritt (ohne Auswahl: alle) | ja | `id`, `body` |
| `postMembersIdWithdrawResignation` | `POST /members/{id}/withdraw-resignation` | Kündigung zurücknehmen: Gruppen und Beiträge, die die Kündigung beendet hat, laufen wie vorher weiter | ja | `id`, `body` |
| `postMembersIdAdmit` | `POST /members/{id}/admit` | Antrag annehmen und Eintrittsdatum setzen | ja | `id`, `body` |
| `postMembersIdReject` | `POST /members/{id}/reject` | Antrag ablehnen | ja | `id`, `body` |
| `postMembersBulk` | `POST /members/bulk` | Viele Mitglieder auf einmal ändern: Gruppe hinzufügen oder beenden (members:write), Zahlweise setzen oder Beitrag zuordnen (fees:write). dryRun zeigt die Änderungen je Mitglied, ohne zu speichern. Über 100 Mitglieder als Hintergrundaufgabe, Antwort 202 | ja | `body` |
| `getProfiles` | `GET /profiles` | Profile der Mitglieder: wartende (Standard), öffentliche oder alle |  |  |
| `getMembersIdProfile` | `GET /members/{id}/profile` | Profil eines Mitglieds (wie das Mitglied es zuletzt gespeichert hat) |  | `id` |
| `getMembersIdProfilePhoto` | `GET /members/{id}/profile/photo` | Profilfoto eines Mitglieds (zur Prüfung vor der Freigabe) |  | `id` |
| `postProfilesMemberIdApprove` | `POST /profiles/{memberId}/approve` | Profil freigeben (genau die gelesene Fassung; danach öffentlich, solange nicht verborgen) | ja | `memberId`, `body` |
| `postProfilesMemberIdRevoke` | `POST /profiles/{memberId}/revoke` | Freigabe zurücknehmen (das Profil ist sofort nicht mehr öffentlich) | ja | `memberId`, `body` |
| `getProfileTypes` | `GET /profile-types` | Profilarten des Vereins |  |  |
| `getChangeRequests` | `GET /change-requests` | Änderungswünsche und Kündigungen aus dem Mitgliederportal |  |  |
| `postChangeRequestsIdAccept` | `POST /change-requests/{id}/accept` | Änderung übernehmen (bei Kündigung mit Austrittsdatum, bei IBAN als Mandatsänderung) | ja | `id`, `body` |
| `postChangeRequestsIdDeny` | `POST /change-requests/{id}/deny` | Änderung ablehnen (mit Begründung an das Mitglied) | ja | `id`, `body` |
| `postMembersIdPortalCode` | `POST /members/{id}/portal-code` | Anmeldecode für das Mitgliederportal ausgeben (falls die E-Mail nicht ankommt); einmal sichtbar, 24 Stunden gültig | ja | `id`, `body` |
| `getCustomFields` | `GET /custom-fields` | Eigene Felder (sensible nur für Zugänge für den ganzen Verein) |  |  |
| `postCustomFields` | `POST /custom-fields` | Eigenes Feld anlegen | ja | `body` |
| `patchCustomFieldsId` | `PATCH /custom-fields/{id}` | Eigenes Feld ändern (der Typ ist fest, sobald Werte existieren) | ja | `id`, `body` |
| `deleteCustomFieldsId` | `DELETE /custom-fields/{id}` | Eigenes Feld löschen; mit Werten nur, wenn der Name zur Bestätigung eingegeben wird | ja | `id`, `body` |
| `getHouseholds` | `GET /households` | Haushalte mit zahlender Person, Mitgliedern und Familienrabatt |  |  |
| `postHouseholds` | `POST /households` | Haushalt anlegen (bestimmt, wer die Beiträge zahlt: braucht auch Beitragsrechte) | ja | `body` |
| `patchHouseholdsId` | `PATCH /households/{id}` | Haushalt ändern: Name, zahlende Person, Mitglieder (die zahlende Person geht nur mit Nachfolge) | ja | `id`, `body` |
| `deleteHouseholdsId` | `DELETE /households/{id}` | Haushalt auflösen (die Mitglieder bleiben, werden wieder einzeln abgerechnet) | ja | `id`, `body` |
| `postHouseholdsIdTariffPreview` | `POST /households/{id}/tariff/preview` | Tarifwechsel prüfen und betroffene Hauptbeiträge anzeigen | ja | `id`, `body` |
| `putHouseholdsIdTariff` | `PUT /households/{id}/tariff` | Haushaltstarif ab einem Stichtag zuordnen oder beenden | ja | `id`, `body` |
| `postHouseholdsIdRules` | `POST /households/{id}/rules` | Familienrabatt ab einem Datum festlegen (gilt bis zur nächsten Regel) | ja | `id`, `body` |
| `getHouseholdsSuggestions` | `GET /households/suggestions` | Mögliche Haushalte: Mitglieder, die per Lastschrift von demselben Konto zahlen — als neuer Haushalt oder als Nachtrag zu einem bestehenden |  |  |
| `postHouseholdsSuggestionsDismiss` | `POST /households/suggestions/dismiss` | Vorschlag ablehnen: „kein gemeinsamer Haushalt“ | ja | `body` |
| `getMembersIdPayer` | `GET /members/{id}/payer` | Wer für das Mitglied zahlt (Haushalt oder selbst), mit fester Debitornummer, und für wen diese Person noch zahlt |  | `id` |
| `getMembersIdStatement` | `GET /members/{id}/statement` | Kontoauszug der zahlenden Person: Rechnungen, Gutschriften und Zahlungen mit Saldo (positiv = offen gegenüber dem Verein) |  | `id` |
| `getMembersIdStatementPdf` | `GET /members/{id}/statement.pdf` | Kontoauszug der zahlenden Person als PDF |  | `id` |
| `getMembersDuplicates` | `GET /members/duplicates` | Mögliche Dubletten mit Punktzahl und übereinstimmenden Feldern |  |  |
| `postMembersDuplicatesDismiss` | `POST /members/duplicates/dismiss` | Paar als „keine Dublette“ merken | ja | `body` |
| `postMembersDuplicatesResolve` | `POST /members/duplicates/resolve` | Dublette archivieren (nur ohne Finanzdaten); die Mitgliedschaft endet heute mit dem Grund „Dublette“ | ja | `body` |
| `getMemberViews` | `GET /member-views` | Gespeicherte Ansichten der Mitgliederliste oder Ehrungen (eigene und mit Deiner Rolle geteilte) |  |  |
| `postMemberViews` | `POST /member-views` | Ansicht speichern (privat oder für eine Rolle) | ja | `body` |
| `patchMemberViewsId` | `PATCH /member-views/{id}` | Filter einer eigenen Ansicht aktualisieren | ja | `id`, `body` |
| `deleteMemberViewsId` | `DELETE /member-views/{id}` | Ansicht löschen (eigene, oder geteilte mit Einstellungsrechten) | ja | `id`, `body` |
| `getReportsCensus` | `GET /reports/census` | Bestandserhebung für Landessportbund/DOSB: Mitglieder am 1. Januar nach Altersgruppe und Geschlecht, gesamt und je Abteilung |  | `year` |
| `getReportsCensusCsv` | `GET /reports/census.csv` | Bestandserhebung als CSV (Semikolon, UTF-8) |  | `year` |
| `getReportsCensusBlsvXlsx` | `GET /reports/census/blsv.xlsx` | BLSV-Bestandsmeldung zum 1. Januar als Excel-Datei |  | `year` |
| `getReportsHonours` | `GET /reports/honours` | Ehrungen eines Jahres: Vereinsjubiläen (ab 10 Jahre, alle 5 Jahre) und runde Geburtstage der aktuellen Mitglieder |  | `year` |
| `postMembersIdHonours` | `POST /members/{id}/honours` | Verliehene Ehrung eintragen (z. B. Ehrennadel), mit Datum und Beschluss | ja | `id`, `body` |
| `deleteMembersIdHonoursHonourId` | `DELETE /members/{id}/honours/{honourId}` | Eingetragene Ehrung entfernen (Tippfehler) | ja | `id`, `honourId` |
| `getWorkHoursSettings` | `GET /work-hours/settings` | Regel für Arbeitsstunden eines Jahres (ohne Jahr: das laufende) |  |  |
| `putWorkHoursSettings` | `PUT /work-hours/settings` | Regel für Arbeitsstunden ab einem Jahr festlegen (gilt bis zur nächsten Regel; abgerechnete Jahre behalten ihre Werte) | ja | `body` |
| `getWorkHours` | `GET /work-hours` | Arbeitsstunden eines Jahres je Mitglied: Soll, geleistet, offen, Ersatzgeld |  | `year` |
| `getWorkHoursEntries` | `GET /work-hours/entries` | Geleistete Stunden eines Mitglieds im Jahr |  | `year`, `memberId` |
| `postWorkHoursEntries` | `POST /work-hours/entries` | Geleistete Stunden eintragen (Abteilungsleitungen für ihre Abteilung) | ja | `body` |
| `deleteWorkHoursEntriesId` | `DELETE /work-hours/entries/{id}` | Falsch eingetragene Stunden löschen (vor der Abrechnung des Jahres) | ja | `id` |
| `postWorkHoursSettle` | `POST /work-hours/settle` | Ersatzgeld abrechnen: je Mitglied mit fehlenden Stunden ein Rechnungsentwurf (einmal je Jahr) | ja | `body` |
| `getAssemblies` | `GET /assemblies` | Mitgliederversammlungen |  |  |
| `postAssemblies` | `POST /assemblies` | Versammlung mit Tagesordnung anlegen | ja | `body` |
| `getAssembliesId` | `GET /assemblies/{id}` | Eine Versammlung mit Tagesordnung, Anwesenheit und Ergebnissen |  | `id` |
| `putAssembliesId` | `PUT /assemblies/{id}` | Versammlung und Tagesordnung ändern (nur vor der Einladung) | ja | `id`, `body` |
| `putAssembliesIdItems` | `PUT /assemblies/{id}/items` | Tagesordnung ändern: Punkte hinzufügen, entfernen, umsortieren (bis zum Abschluss; nach der Einladung nur mit confirmAfterInvitation) | ja | `id`, `body` |
| `postAssembliesIdInvite` | `POST /assemblies/{id}/invite` | Einladung mit Tagesordnung per E-Mail an alle aktuellen Mitglieder, bei Vorstandssitzungen an die Gruppe (prüft die Einladungsfrist); wer keine E-Mail hat, wird für den Brief gelistet | ja | `id`, `body` |
| `putAssembliesIdAttendance` | `PUT /assemblies/{id}/attendance` | Anwesende Mitglieder festhalten (ersetzt die Liste) | ja | `id`, `body` |
| `putAssembliesIdItemsItemId` | `PUT /assemblies/{id}/items/{itemId}` | Ergebnis eines Tagesordnungspunktes festhalten (Stimmen und Beschluss) | ja | `id`, `itemId`, `body` |
| `postAssembliesIdClose` | `POST /assemblies/{id}/close` | Versammlung abschließen: Versammlungsleitung und Protokoll; danach unveränderlich | ja | `id`, `body` |
| `getAssembliesIdMinutesPdf` | `GET /assemblies/{id}/minutes.pdf` | Protokoll als PDF (Entwurf, solange die Versammlung nicht abgeschlossen ist) |  | `id` |
| `getMembersIdContacts` | `GET /members/{id}/contacts` | Kontaktverlauf (Anrufe, Treffen, Briefe); private Einträge nur für ihre Verfasser:in |  | `id` |
| `postMembersIdContacts` | `POST /members/{id}/contacts` | Eintrag im Kontaktverlauf | ja | `id`, `body` |
| `deleteMembersIdContactsEntryId` | `DELETE /members/{id}/contacts/{entryId}` | Eigenen Eintrag im Kontaktverlauf löschen | ja | `id`, `entryId` |

## 9.6 Gruppen (`groups`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getGroups` | `GET /groups` | Gruppen und Abteilungen mit aktueller Mitgliederzahl |  |  |
| `postGroups` | `POST /groups` | Gruppe anlegen | ja | `body` |
| `patchGroupsId` | `PATCH /groups/{id}` | Gruppe ändern | ja | `id`, `body` |
| `postGroupsIdArchive` | `POST /groups/{id}/archive` | Gruppe archivieren (Verlauf bleibt erhalten) | ja | `id`, `body` |
| `postGroupsIdUnarchive` | `POST /groups/{id}/unarchive` | Gruppe wiederherstellen | ja | `id`, `body` |
| `getGroupsIdAgeMoves` | `GET /groups/{id}/age-moves` | Anstehende Wechsel nach Alter (Vorschau, mit überfälligen) |  | `id` |
| `getGroupsIdMembers` | `GET /groups/{id}/members` | Mitglieder einer Gruppe an einem Stichtag |  | `id` |
| `postGroupMemberships` | `POST /group-memberships` | Mitglied ab einem Datum in eine Gruppe aufnehmen | ja | `body` |
| `patchGroupMembershipsId` | `PATCH /group-memberships/{id}` | Gruppenzugehörigkeit beginnen, beenden oder Zeitraum korrigieren | ja | `id`, `body` |
| `deleteGroupMembershipsId` | `DELETE /group-memberships/{id}` | Falsch erfasste Gruppenzugehörigkeit löschen (wird protokolliert) | ja | `id`, `body` |

## 9.7 Zugänge und Rollen (`access`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getRoles` | `GET /roles` | Rollen (eingebaute und eigene) |  |  |
| `postRoles` | `POST /roles` | Eigene Rolle anlegen (z. B. als Kopie einer eingebauten) | ja | `body` |
| `patchRolesId` | `PATCH /roles/{id}` | Eigene Rolle ändern (eingebaute Rollen sind unveränderlich) | ja | `id`, `body` |
| `deleteRolesId` | `DELETE /roles/{id}` | Eigene Rolle löschen, wenn sie niemandem zugewiesen ist | ja | `id`, `body` |
| `getUsers` | `GET /users` | Zugänge zur Verwaltung |  |  |
| `postUsers` | `POST /users` | Zugang anlegen und Einladungslink erzeugen (Link wird nur einmal angezeigt) | ja | `body` |
| `postUsersIdInvite` | `POST /users/{id}/invite` | Neuen Einladungslink erzeugen (der alte wird ungültig) | ja | `id`, `body` |
| `postUsersIdTotpReset` | `POST /users/{id}/totp/reset` | Zweiten Faktor eines Zugangs zurücksetzen, TOTP wie Passkeys (Handy verloren); die Person richtet ihn neu ein | ja | `id`, `body` |
| `patchUsersId` | `PATCH /users/{id}` | Zugang ändern: Name, sperren/entsperren, Rollen | ja | `id`, `body` |
| `getUsersIdPermissions` | `GET /users/{id}/permissions` | Effektive Rechte eines Zugangs prüfen |  | `id` |
| `getApiTokens` | `GET /api-tokens` | API-Schlüssel |  |  |
| `postApiTokens` | `POST /api-tokens` | API-Schlüssel mit einer Rolle erstellen (wird nur einmal angezeigt) | ja | `body` |
| `postApiTokensIdRevoke` | `POST /api-tokens/{id}/revoke` | API-Schlüssel widerrufen | ja | `id`, `body` |
| `getAuditEvents` | `GET /audit-events` | Änderungsprotokoll (neueste zuerst) |  |  |

## 9.8 Beiträge (`fees`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getFeePlans` | `GET /fee-plans` | Beiträge mit Preisverlauf |  |  |
| `postFeePlans` | `POST /fee-plans` | Beitrag mit erstem Preis anlegen | ja | `body` |
| `patchFeePlansId` | `PATCH /fee-plans/{id}` | Name, Positionstext oder Erlöskonto, Sphäre und Kostenstelle ändern (gilt für künftig ausgestellte Rechnungen) | ja | `id`, `body` |
| `deleteFeePlansId` | `DELETE /fee-plans/{id}` | Beitrag löschen, solange nicht abgerechnet (löscht auch seine Zuordnungen) | ja | `id`, `body` |
| `postFeePlansIdVersions` | `POST /fee-plans/{id}/versions` | Neuen Preis ab einem Datum festlegen (bereits abgerechnete Zeiträume bleiben unverändert) | ja | `id`, `body` |
| `patchFeePlansIdVersionsVersionId` | `PATCH /fee-plans/{id}/versions/{versionId}` | Preisfassung korrigieren, solange die Beitragsart nicht abgerechnet ist | ja | `id`, `versionId`, `body` |
| `deleteFeePlansIdVersionsVersionId` | `DELETE /fee-plans/{id}/versions/{versionId}` | Preisfassung löschen, solange die Beitragsart nicht abgerechnet ist (nicht die letzte) | ja | `id`, `versionId`, `body` |
| `postFeePlansIdRetire` | `POST /fee-plans/{id}/retire` | Beitrag stilllegen (nicht löschbar, sobald abgerechnet) | ja | `id`, `body` |
| `getMembersIdFees` | `GET /members/{id}/fees` | Beiträge und Zahlungsart eines Mitglieds |  | `id` |
| `patchMembersIdPaymentMethod` | `PATCH /members/{id}/payment-method` | Zahlungsart eines Mitglieds festlegen | ja | `id`, `body` |
| `postMembersIdFeeAssignments` | `POST /members/{id}/fee-assignments` | Beitrag zuordnen (genau ein Hauptbeitrag zu jedem Zeitpunkt) | ja | `id`, `body` |
| `patchFeeAssignmentsId` | `PATCH /fee-assignments/{id}` | Beitragszuordnung ändern: Ende immer; Beginn, Startzeitraum und individueller Betrag, solange nicht abgerechnet | ja | `id`, `body` |
| `deleteFeeAssignmentsId` | `DELETE /fee-assignments/{id}` | Beitragszuordnung löschen, solange sie nicht abgerechnet ist | ja | `id`, `body` |
| `postFeeAssignmentsIdAdjustments` | `POST /fee-assignments/{id}/adjustments` | Beitrag pausieren oder befristet ermäßigen (um einen Betrag je Zeitraum oder um Prozent); nur für noch nicht abgerechnete Tage | ja | `id`, `body` |
| `deleteFeeAdjustmentsId` | `DELETE /fee-adjustments/{id}` | Pause oder Ermäßigung entfernen (nur solange nichts aus ihrem Zeitraum abgerechnet ist) | ja | `id`, `body` |
| `getMembersIdFeeCalculator` | `GET /members/{id}/fee-calculator` | Was zahlt das Mitglied bis zu einem Datum, und warum? (bucht nichts) |  | `until`, `id` |
| `getFeeRuns` | `GET /fee-runs` | Beitragsläufe |  |  |
| `postFeeRuns` | `POST /fee-runs` | Vorschau eines Beitragslaufs erstellen (stellt noch nichts aus) | ja | `body` |
| `getFeeSchedule` | `GET /fee-schedule` | Automatische Vorschau des Beitragslaufs (Tag im Monat, Vorlauf) |  |  |
| `putFeeSchedule` | `PUT /fee-schedule` | Automatische Vorschau einrichten oder abschalten (läuft mit den Rechten der Person, die sie einrichtet) | ja | `body` |
| `getFeeRunsId` | `GET /fee-runs/{id}` | Beitragslauf mit Vorschau |  | `id` |
| `postFeeRunsIdPost` | `POST /fee-runs/{id}/post` | Rechnungen ausstellen: Abrechnungen und Rechnungen aus der Vorschau erstellen (Status posted). Scheitert, wenn sich Daten seit der Vorschau geändert haben. | ja | `id`, `body` |
| `postFeeRunsIdCancel` | `POST /fee-runs/{id}/cancel` | Vorschau verwerfen oder ausgestellten Lauf mit Stornorechnungen aufheben (nur solange kein Geld eingegangen ist) | ja | `id`, `body` |

## 9.9 Rechnungen (`invoices`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getInvoices` | `GET /invoices` | Rechnungen suchen und filtern |  |  |
| `postInvoices` | `POST /invoices` | Rechnungsentwurf anlegen | ja | `body` |
| `getInvoicesId` | `GET /invoices/{id}` | Rechnung mit Positionen, Zahlungen und Mahnungen (ETag für If-Match bei Entwürfen) |  | `id` |
| `patchInvoicesId` | `PATCH /invoices/{id}` | Entwurf ändern (ausgestellte Rechnungen sind unveränderlich) | ja | `id`, `body` |
| `deleteInvoicesId` | `DELETE /invoices/{id}` | Entwurf löschen | ja | `id`, `body` |
| `getInvoicesIdPdf` | `GET /invoices/{id}/pdf` | PDF der ausgestellten Rechnung (immer dieselben Bytes) |  | `id` |
| `postInvoicesDunningLettersPdf` | `POST /invoices/dunning-letters.pdf` | Mahnschreiben zum Drucken: offene Rechnungen mit ihrer letzten Mahnstufe als ein PDF (nach Postleitzahl, Duplex) | ja | `body` |
| `postInvoicesLettersPdf` | `POST /invoices/letters.pdf` | Briefe drucken: ausgestellte Rechnungen als ein PDF, nach Postleitzahl sortiert und für Duplexdruck auf gerade Seitenzahlen aufgefüllt | ja | `body` |
| `getInvoicesIdXrechnungXml` | `GET /invoices/{id}/xrechnung.xml` | E-Rechnung (XRechnung, CII) der ausgestellten Rechnung, unverändert wie bei der Ausstellung erzeugt |  | `id` |
| `postInvoicesIdIssue` | `POST /invoices/{id}/issue` | Entwurf ausstellen: fortlaufende Nummer, danach unveränderlich | ja | `id`, `body` |
| `postInvoicesIdCancel` | `POST /invoices/{id}/cancel` | Rechnung mit Stornorechnung aufheben | ja | `id`, `body` |
| `postInvoicesIdPayments` | `POST /invoices/{id}/payments` | Zahlungseingang von Hand erfassen (bar, Überweisung) | ja | `id`, `body` |
| `postAllocationsIdReverse` | `POST /allocations/{id}/reverse` | Zahlung oder Ausbuchung zurücknehmen | ja | `id`, `body` |
| `postInvoicesIdWriteOff` | `POST /invoices/{id}/write-off` | Offenen Betrag als uneinbringlich ausbuchen | ja | `id`, `body` |
| `getDunningProposal` | `GET /dunning/proposal` | Rechnungen, die die nächste Mahnstufe erreicht haben |  |  |
| `postInvoicesIdDunning` | `POST /invoices/{id}/dunning` | Mahnstufe anwenden (Mahngebühr als eigene Rechnung). Versand ist ein eigener Schritt. | ja | `id`, `body` |
| `postInvoicesIdDunningHold` | `POST /invoices/{id}/dunning-hold` | Mahnungen bis zu einem Datum aussetzen (z. B. Ratenzahlung) | ja | `id`, `body` |
| `getArticles` | `GET /articles` | Artikel für Rechnungspositionen (ohne archivierte, außer auf Wunsch) |  |  |
| `postArticles` | `POST /articles` | Artikel anlegen | ja | `body` |
| `putArticlesId` | `PUT /articles/{id}` | Artikel ändern (bestehende Rechnungen behalten ihre Positionen) | ja | `id`, `body` |
| `getOffers` | `GET /offers` | Angebote, neueste zuerst |  |  |
| `postOffers` | `POST /offers` | Angebot als Entwurf anlegen | ja | `body` |
| `getOffersId` | `GET /offers/{id}` | Angebot mit Positionen |  | `id` |
| `patchOffersId` | `PATCH /offers/{id}` | Entwurf ändern | ja | `id`, `body` |
| `deleteOffersId` | `DELETE /offers/{id}` | Entwurf löschen | ja | `id` |
| `postOffersIdIssue` | `POST /offers/{id}/issue` | Angebot ausstellen: Nummer, Datum, Gültigkeit (Standard 30 Tage); das PDF wird gespeichert | ja | `id`, `body` |
| `getOffersIdPdf` | `GET /offers/{id}/pdf` | Angebot als PDF (gespeichert beim Ausstellen) |  | `id` |
| `postOffersIdAccept` | `POST /offers/{id}/accept` | Als angenommen markieren | ja | `id`, `body` |
| `postOffersIdDecline` | `POST /offers/{id}/decline` | Als abgelehnt markieren | ja | `id`, `body` |
| `postOffersIdConvert` | `POST /offers/{id}/convert` | Aus dem Angebot einen Rechnungsentwurf machen (einmal) | ja | `id`, `body` |
| `getSettingsPaypal` | `GET /settings/paypal` | PayPal-Zugang für Zahlungen im Mitgliederportal (ohne Geheimnis) |  |  |
| `putSettingsPaypal` | `PUT /settings/paypal` | PayPal-Zugang einrichten (Client-ID, Secret, Webhook-ID; Sandbox oder Live) | ja | `body` |

## 9.10 SEPA (`sepa`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getMembersIdMandates` | `GET /members/{id}/mandates` | SEPA-Mandate des Mitglieds (Kontoinhaber:in ist die Person des Mitglieds) |  | `id` |
| `postMembersIdMandates` | `POST /members/{id}/mandates` | SEPA-Mandat erfassen (ersetzt ein aktives Mandat) | ja | `id`, `body` |
| `postMandatesIdRevoke` | `POST /mandates/{id}/revoke` | Mandat widerrufen | ja | `id`, `body` |
| `postMandatesIdActivate` | `POST /mandates/{id}/activate` | Unterschriebenes Mandat liegt vor: aktivieren | ja | `id`, `body` |
| `postMandatesIdAccount` | `POST /mandates/{id}/account` | Neue Bankverbindung zum bestehenden Mandat (gleiche Kontoinhaber:in; Referenz bleibt, keine neue Unterschrift) | ja | `id`, `body` |
| `postMandatesIdLastCollected` | `POST /mandates/{id}/last-collected` | Datum der letzten Lastschrift eines übernommenen Mandats eintragen; ein abgelaufenes Mandat wird wieder aktiv, wenn dieses Datum innerhalb von 36 Monaten liegt | ja | `id`, `body` |
| `getMembersIdMandateFormPdf` | `GET /members/{id}/mandate-form.pdf` | Mandatsformular zum Ausfüllen als PDF (ohne IBAN und Mandatsreferenz) |  | `id` |
| `postMandateFormsLettersPdf` | `POST /mandate-forms/letters.pdf` | Mandatsformulare als ein PDF zum Drucken (nach Postleitzahl, für Duplexdruck) | ja | `body` |
| `postMandateFormsSend` | `POST /mandate-forms/send` | Mandatsformulare per E-Mail verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet | ja | `body` |
| `getMembersIdMandateNoticePdf` | `GET /members/{id}/mandate-notice.pdf` | Mitteilung der Mandatsdaten als PDF-Brief (IBAN verdeckt) |  | `id` |
| `postMandateNoticesLettersPdf` | `POST /mandate-notices/letters.pdf` | Mitteilungen der Mandatsdaten als ein PDF zum Drucken (nach Postleitzahl, für Duplexdruck) | ja | `body` |
| `postMandateNoticesSend` | `POST /mandate-notices/send` | Mandatsdaten per E-Mail mitteilen; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet, wer kein Mandat hat, ausgelassen | ja | `body` |
| `getCollectionRunsCandidates` | `GET /collection-runs/candidates` | Offene Posten mit Einzugsbereitschaft |  |  |
| `postPrenotificationsLettersPdf` | `POST /prenotifications/letters.pdf` | Vorabankündigungen für Rechnungen, die vor dem Mandat ausgestellt wurden, als ein PDF zum Drucken (gilt mit dem Druck als angekündigt) | ja | `body` |
| `postPrenotificationsSend` | `POST /prenotifications/send` | Vorabankündigungen für Rechnungen, die vor dem Mandat ausgestellt wurden, per E-Mail (Rechnung im Anhang); einziehbar, sobald die E-Mail versendet ist. Wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet. | ja | `body` |
| `getCollectionRuns` | `GET /collection-runs` | Lastschrifteinzüge und Überweisungsläufe |  |  |
| `postCollectionRuns` | `POST /collection-runs` | Einzug anlegen und SEPA-Datei erzeugen (XSD-geprüft). Jede Rechnung kann nur in einem laufenden Einzug sein. | ja | `body` |
| `getCollectionRunsId` | `GET /collection-runs/{id}` | Einzug mit Dateien und Positionen |  | `id` |
| `postCollectionRunsIdSubmitted` | `POST /collection-runs/{id}/submitted` | Vermerken, dass die Datei bei der Bank eingereicht wurde | ja | `id`, `body` |
| `postCollectionRunsIdRelease` | `POST /collection-runs/{id}/release` | Einzug freigeben: Rechnungen werden wieder einziehbar. Nach dem Download nur mit der Bestätigung, dass die Datei nie eingereicht wurde. | ja | `id`, `body` |

## 9.11 Bank (`banking`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getBankAccounts` | `GET /bank-accounts` | Bankkonten mit Saldo |  |  |
| `postBankAccounts` | `POST /bank-accounts` | Bankkonto anlegen | ja | `body` |
| `patchBankAccountsId` | `PATCH /bank-accounts/{id}` | Bankkonto ändern | ja | `id`, `body` |
| `postBankAccountsIdImports` | `POST /bank-accounts/{id}/imports` | Kontoauszug importieren (CAMT.053 oder CSV); doppelte Buchungen werden erkannt, danach automatischer Abgleich | ja | `id`, `body` |
| `deleteBankImportsId` | `DELETE /bank-imports/{id}` | Import zurückrollen, solange nichts davon zugeordnet ist | ja | `id`, `body` |
| `getBankImports` | `GET /bank-imports` | Importierte Kontoauszüge |  |  |
| `getBankTransactions` | `GET /bank-transactions` | Kontobewegungen; status=unmatched ist der Abgleich-Eingang mit Vorschlägen |  |  |
| `postBankTransactionsIdAllocate` | `POST /bank-transactions/{id}/allocate` | Zahlungseingang Rechnungen zuordnen (Summe muss dem Betrag entsprechen) | ja | `id`, `body` |
| `getBankTransactionsIdReceiptCandidates` | `GET /bank-transactions/{id}/receipt-candidates` | Belege für eine Ausgabe: offene oder schon vom selben Konto bezahlte, nicht zugeordnete; gleicher Betrag zuerst. Suche nach Lieferant, Nummer oder Betrag |  | `id` |
| `postBankTransactionsIdReceipt` | `POST /bank-transactions/{id}/receipt` | Ausgabe einem Beleg zuordnen: ein offener Beleg wird am Buchungstag über das Bankkonto bezahlt und gebucht; ein schon vom selben Konto bezahlter wird nur verknüpft | ja | `id`, `body` |
| `postBankTransactionsBook` | `POST /bank-transactions/book` | Mehrere Kontobewegungen ohne Rechnung auf ein Konto buchen (Sphäre, Kostenstelle, Steuersatz gemeinsam) | ja | `body` |
| `postBankTransactionsIdSplit` | `POST /bank-transactions/{id}/split` | Eine Kontobewegung auf mehrere Rechnungen und/oder Buchhaltungskonten aufteilen (Summe muss dem Betrag auf den Cent entsprechen) | ja | `id`, `body` |
| `postBankTransactionsIdIgnore` | `POST /bank-transactions/{id}/ignore` | Buchung ohne Rechnung abhaken (z. B. Bankgebühr), mit Notiz | ja | `id`, `body` |
| `postBankTransactionsIdUnmatch` | `POST /bank-transactions/{id}/unmatch` | Zuordnung aufheben: Zahlungen werden zurückgenommen, Einzugspositionen wieder offen | ja | `id`, `body` |
| `postBankTransactionsIdReturn` | `POST /bank-transactions/{id}/return` | Rücklastschrift von Hand einer Einzugsposition zuordnen (wenn die Bank keine Referenz liefert) | ja | `id`, `body` |
| `getBankTransactionsIdCollectionFiles` | `GET /bank-transactions/{id}/collection-files` | Einzugsdateien, zu denen eine Sammelgutschrift gehören kann (nicht abgerechnete Lastschriftdateien desselben Kontos), mit Angabe, ob der Betrag passt |  | `id` |
| `postBankTransactionsIdCollection` | `POST /bank-transactions/{id}/collection` | Sammelgutschrift von Hand einer Einzugsdatei zuordnen: begleicht die noch offenen Positionen, wenn der Betrag genau der Summe der ganzen Datei entspricht (zurückgegebene Positionen eingeschlossen) | ja | `id`, `body` |
| `postBankTransactionsMatch` | `POST /bank-transactions/match` | Automatischen Abgleich für alle offenen Buchungen erneut laufen lassen | ja | `body` |
| `getBankRules` | `GET /bank-rules` | Buchungsregeln für Kontobewegungen |  |  |
| `postBankRules` | `POST /bank-rules` | Buchungsregel anlegen (Bedingungen → Konto, Sphäre, Kostenstelle oder zahlende Person) | ja | `body` |
| `putBankRulesId` | `PUT /bank-rules/{id}` | Buchungsregel ändern | ja | `id`, `body` |
| `deleteBankRulesId` | `DELETE /bank-rules/{id}` | Buchungsregel löschen (Buchungen bleiben) | ja | `id`, `body` |
| `postBankRulesPreview` | `POST /bank-rules/preview` | Vorschau: welche offenen Kontobewegungen eine (auch noch nicht gespeicherte) Regel treffen würde | ja | `body` |

## 9.12 Termine (`events`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getCalendars` | `GET /calendars` | Kalender |  |  |
| `postCalendars` | `POST /calendars` | Kalender anlegen | ja | `body` |
| `patchCalendarsId` | `PATCH /calendars/{id}` | Kalender ändern | ja | `id`, `body` |
| `postCalendarsIdFeed` | `POST /calendars/{id}/feed` | ICS-Abo-Link erzeugen; ein neuer Link macht den alten ungültig | ja | `id`, `body` |
| `getPublicCalendarsIdEvents` | `GET /public/calendars/{id}/events` | Öffentlicher Kalender für die Website: Termine der nächsten Wochen (nur wenn der Kalender öffentlich ist) |  | `id` |
| `getEvents` | `GET /events` | Termine in einem Zeitraum (Serien aufgelöst) |  | `from`, `to` |
| `postEvents` | `POST /events` | Termin oder Serie anlegen | ja | `body` |
| `getEventsIdOccurrencesDate` | `GET /events/{id}/occurrences/{date}` | Ein Termin an einem Tag mit Rückmeldungen |  | `id`, `date` |
| `getCalendarsIdAttendanceCsv` | `GET /calendars/{id}/attendance.csv` | Anwesenheitsliste eines Kalenders für einen Zeitraum (Mitglieder × Termine, für Zuschussanträge); CSV mit Semikolon |  | `from`, `to`, `id` |
| `postCalendarsIdImport` | `POST /calendars/{id}/import` | Termine aus einer ICS-Datei (z. B. Google, Outlook, Campai-Kalenderabo) oder einer CSV-Terminliste (z. B. Campai-Export: Titel, Beginn, Ende, Ort, Beschreibung) übernehmen; schon übernommene werden übersprungen | ja | `id`, `body` |
| `patchEventsId` | `PATCH /events/{id}` | Termin ändern: nur diesen, diesen und alle folgenden, oder die ganze Serie | ja | `id`, `body` |
| `deleteEventsId` | `DELETE /events/{id}` | Termin absagen: nur diesen, diesen und alle folgenden, oder die ganze Serie | ja | `id`, `body` |
| `putEventsIdOccurrencesDateParticipantsMemberId` | `PUT /events/{id}/occurrences/{date}/participants/{memberId}` | Rückmeldung oder Anwesenheit eintragen (mit Warteliste und Nachrücken) | ja | `id`, `date`, `memberId`, `body` |
| `getBirthdays` | `GET /birthdays` | Geburtstage im Zeitraum (nur mit Recht auf das Geburtsdatum) |  | `from`, `to` |

## 9.13 Kommunikation (`communication`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `postMessagesRecipients` | `POST /messages/recipients` | Empfänger:innen ermitteln (mit Ausschlüssen und Gründen) | ja | `body` |
| `postMessagesLetterRecipients` | `POST /messages/letter-recipients` | Briefempfänger:innen und Ausschlüsse ermitteln | ja | `body` |
| `postMessagesLettersPdf` | `POST /messages/letters.pdf` | Entwurf als Einzel- oder Serienbrief drucken | ja | `body` |
| `postMessagesPreview` | `POST /messages/preview` | Betreff und Text für ein Mitglied oder einen Kontakt einsetzen | ja | `body` |
| `postMessages` | `POST /messages` | E-Mail an die Empfänger:innen senden (über die Warteschlange) | ja | `body` |
| `getMessages` | `GET /messages` | Versendete E-Mails |  |  |
| `postInvoicesSendMail` | `POST /invoices/send-mail` | Rechnungen per E-Mail mit PDF verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Ausdrucken gelistet | ja | `body` |
| `getMailTemplates` | `GET /mail-templates` | Vorlagen: eigene und System-Texte (Rechnung, Mahnung, Einladung, SEPA-Mandat) |  |  |
| `postMailTemplates` | `POST /mail-templates` | Eigene Vorlage anlegen | ja | `body` |
| `putMailTemplatesId` | `PUT /mail-templates/{id}` | Vorlage oder System-Text ändern | ja | `id`, `body` |
| `deleteMailTemplatesId` | `DELETE /mail-templates/{id}` | Vorlage löschen; bei System-Texten gilt danach wieder der Standardtext | ja | `id` |
| `postDeliveriesIdBounce` | `POST /deliveries/{id}/bounce` | Zustellung von Hand als unzustellbar markieren (sperrt die Adresse) | ja | `id`, `body` |
| `postMailUnblock` | `POST /mail/unblock` | Gesperrte Adresse wieder freigeben (z. B. nachdem das Postfach korrigiert ist); Abmeldungen bleiben bestehen | ja | `body` |
| `getMessagesStatus` | `GET /messages/status` | Ob der Versand gerade pausiert ist (und warum) |  |  |
| `getMessagesId` | `GET /messages/{id}` | Nachricht mit Zustellprotokoll |  | `id` |
| `getMembersIdDeliveries` | `GET /members/{id}/deliveries` | E-Mails an ein Mitglied |  | `id` |
| `postMailTest` | `POST /mail/test` | Test-E-Mail an Dich selbst schicken (prüft die SMTP-Einstellungen, mit SPF- und DMARC-Hinweisen) | ja | `body` |
| `postMailResume` | `POST /mail/resume` | Angehaltenen Versand fortsetzen (nachdem die SMTP-Einstellungen stimmen) | ja | `body` |
| `getPolls` | `GET /polls` | Umfragen mit Ergebnis |  |  |
| `postPolls` | `POST /polls` | Umfrage starten: aktuelle Mitglieder (oder eine Gruppe) antworten im Mitgliederportal, eine Antwort je Mitgliedschaft | ja | `body` |
| `postPollsIdClose` | `POST /polls/{id}/close` | Umfrage vorzeitig beenden | ja | `id`, `body` |

## 9.14 Dokumente (`documents`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getFolders` | `GET /folders` | Ordner, die Du sehen darfst |  |  |
| `postFolders` | `POST /folders` | Ordner anlegen | ja | `body` |
| `patchFoldersId` | `PATCH /folders/{id}` | Ordner umbenennen, verschieben oder Zugriff ändern | ja | `id`, `body` |
| `deleteFoldersId` | `DELETE /folders/{id}` | Leeren Ordner löschen | ja | `id` |
| `getFilesIdContent` | `GET /files/{id}/content` | Datei herunterladen (die gespeicherten Bytes, mit Prüfsummenkontrolle) |  | `id` |
| `patchFilesId` | `PATCH /files/{id}` | Datei umbenennen, verschieben, Aufbewahrung oder Sperre ändern (gilt für alle Fassungen) | ja | `id`, `body` |
| `deleteFilesId` | `DELETE /files/{id}` | Datei mit allen Fassungen löschen (nicht bei Sperre oder laufender Aufbewahrungsfrist) | ja | `id` |
| `getInventory` | `GET /inventory` | Inventar mit offenen Ausleihen |  |  |
| `postInventory` | `POST /inventory` | Gegenstand ins Inventar aufnehmen | ja | `body` |
| `putInventoryId` | `PUT /inventory/{id}` | Gegenstand ändern oder ausmustern | ja | `id`, `body` |
| `postInventoryIdLoans` | `POST /inventory/{id}/loans` | Ausleihen an ein Mitglied | ja | `id`, `body` |
| `postInventoryLoansIdReturn` | `POST /inventory/loans/{id}/return` | Rückgabe festhalten | ja | `id`, `body` |

## 9.15 Mitgliederportal (`portal`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPortalConfig` | `GET /portal/config` | Öffentliche Portal-Einstellungen des Vereins für die Anmeldeseite |  |  |
| `getPortalMe` | `GET /portal/me` | Meine Mitgliedschaften (alle unter meiner E-Mail-Adresse) |  |  |
| `getPortalInvoices` | `GET /portal/invoices` | Meine Rechnungen |  |  |
| `getPortalInvoicesIdPdf` | `GET /portal/invoices/{id}/pdf` | Rechnung als PDF |  | `id` |
| `getPortalMembersIdCertificatePdf` | `GET /portal/members/{id}/certificate.pdf` | Eigene Mitgliedsbescheinigung als PDF |  | `id` |
| `getPortalInvoicesIdQrSvg` | `GET /portal/invoices/{id}/qr.svg` | GiroCode zum Bezahlen per Banking-App (nur offene Rechnungen) |  | `id` |
| `getPortalPolls` | `GET /portal/polls` | Umfragen für meine Mitgliedschaften |  |  |
| `postPortalPollsIdVote` | `POST /portal/polls/{id}/vote` | Antworten (bis zum Ende änderbar) | ja | `id`, `body` |
| `getPortalProfilesMemberId` | `GET /portal/profiles/{memberId}` | Mein Profil (für die Profilseite des Vereins, nach Freigabe durch den Vorstand) |  | `memberId` |
| `putPortalProfilesMemberId` | `PUT /portal/profiles/{memberId}` | Profil speichern (Änderungen am öffentlichen Inhalt braucht der Vorstand neu frei; Verbergen wirkt sofort) | ja | `memberId`, `body` |
| `postPortalExpenses` | `POST /portal/expenses` | Auslage zur Erstattung einreichen | ja | `body` |
| `getPortalExpenses` | `GET /portal/expenses` | Meine eingereichten Auslagen |  |  |
| `getPortalDocuments` | `GET /portal/documents` | Dokumente, die der Verein mit Mitgliedern teilt |  |  |
| `getPortalDocumentsId` | `GET /portal/documents/{id}` | Geteiltes Dokument herunterladen |  | `id` |
| `putPortalDirectoryMemberIdVisibility` | `PUT /portal/directory/{memberId}/visibility` | Eigenen Eintrag im Mitgliederverzeichnis verbergen oder wieder zulassen | ja | `memberId`, `body` |
| `getPortalDirectory` | `GET /portal/directory` | Mitgliederverzeichnis: aktuelle Mitglieder mit dem, was sie für Mitglieder freigeben |  |  |
| `getPortalDonationReceipts` | `GET /portal/donation-receipts` | Meine Zuwendungsbestätigungen |  |  |
| `getPortalDonationReceiptsIdPdf` | `GET /portal/donation-receipts/{id}/pdf` | Zuwendungsbestätigung als PDF |  | `id` |
| `postPortalChangeRequests` | `POST /portal/change-requests` | Eigene Daten ändern: Telefon sofort, alles andere nach Prüfung durch den Verein | ja | `body` |
| `postPortalResignation` | `POST /portal/resignation` | Kündigung einreichen; der Verein bestätigt sie | ja | `body` |
| `getPortalEvents` | `GET /portal/events` | Termine der für mich sichtbaren Kalender in einem Zeitraum |  | `from`, `to` |
| `putPortalEventsIdOccurrencesDateRsvp` | `PUT /portal/events/{id}/occurrences/{date}/rsvp` | Zu- oder absagen (nur kostenlose Termine mit Rückmeldung) | ja | `id`, `date`, `body` |
| `getPortalCalendarFeed` | `GET /portal/calendar-feed` | Ob ein persönlicher Kalender-Abo-Link besteht (der Link selbst wird nur beim Erzeugen gezeigt) |  |  |
| `postPortalCalendarFeed` | `POST /portal/calendar-feed` | Kalender-Abo-Link erzeugen; ein neuer Link macht den alten ungültig | ja | `body` |
| `deletePortalCalendarFeed` | `DELETE /portal/calendar-feed` | Kalender-Abo-Link widerrufen | ja | `body` |

## 9.16 Aufnahme (`applications`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPublicFormsSlug` | `GET /public/forms/{slug}` | Aufnahmeformular (öffentlich) |  | `slug` |
| `postPublicFormsSlugSignature` | `POST /public/forms/{slug}/signature` | Handy-Unterschrift starten | ja | `slug`, `body` |
| `postPublicSignaturePhone` | `POST /public/signature/phone` | Mandat anzeigen oder einmalig unterschreiben | ja | `body` |
| `postPublicSignatureCollect` | `POST /public/signature/collect` | Unterschrift abholen oder Übergabe abbrechen | ja | `body` |
| `postPublicFormsSlugSubmit` | `POST /public/forms/{slug}/submit` | Aufnahmeantrag abschicken (öffentlich; Honeypot, einmaliger Formular-Token mit Mindest-Ausfüllzeit, höchstens 5 je Absender und Stunde) | ja | `slug`, `body` |
| `getApplicationForms` | `GET /application-forms` | Aufnahmeformulare |  |  |
| `postApplicationForms` | `POST /application-forms` | Aufnahmeformular anlegen | ja | `body` |
| `putApplicationFormsId` | `PUT /application-forms/{id}` | Aufnahmeformular ändern (ein neuer Einwilligungstext bekommt eine neue Version) | ja | `id`, `body` |
| `getApplications` | `GET /applications` | Aufnahmeanträge |  |  |
| `postApplicationsIdAccept` | `POST /applications/{id}/accept` | Antrag annehmen: Person, Mitgliedschaft, Gruppen, Beitrag und Mandat in einem Schritt | ja | `id`, `body` |
| `postApplicationsDecide` | `POST /applications/decide` | Anträge ablehnen, als Spam markieren oder aus dem Spam zurückholen (einzeln oder mehrere) | ja | `body` |

## 9.17 Import und Export (`imports`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `postImportsMembersPreview` | `POST /imports/members/preview` | Mitglieder-Import probelaufen lassen (schreibt nichts) | ja | `body` |
| `postImportsMembers` | `POST /imports/members` | Mitglieder importieren, wie im Probelauf gezeigt (Zeilen mit Fehlern werden übersprungen) | ja | `body` |
| `getImports` | `GET /imports` | Bisherige Importe |  |  |
| `postImportsIdRollback` | `POST /imports/{id}/rollback` | Import rückgängig machen (nur solange nichts darauf aufbaut; Änderungen an vorhandenen Mitgliedern und übernommene Debitornummern bleiben) | ja | `id`, `body` |
| `postImportsFeesPreview` | `POST /imports/fees/preview` | Beitragszuordnungen aus der Netxp-Mitgliederliste probelaufen lassen: listet die Beitragsarten der Datei, schreibt nichts | ja | `body` |
| `postImportsFees` | `POST /imports/fees` | Beitragszuordnungen übernehmen, wie im Probelauf gezeigt: am Stichtag laufende Beiträge, abgerechnet erst ab dem Stichtag, ohne Aufnahmegebühr | ja | `body` |
| `postImportsCampaiReport` | `POST /imports/campai/report` | Abnahmebericht: Kontrollsummen aus Campai-Exporten (Mitglieder, Debitoren, Mandate, Abos, offene Posten) neben den Zahlen in OpenVerein (schreibt nichts) | ja | `body` |
| `postImportsMandatesPreview` | `POST /imports/mandates/preview` | Zahler:innen mit Debitornummer und SEPA-Mandaten aus dem bisherigen System probelaufen lassen (schreibt nichts) | ja | `body` |
| `postImportsMandates` | `POST /imports/mandates` | Debitornummern und SEPA-Mandate übernehmen, wie im Probelauf gezeigt: Referenz und Unterschriftsdatum bleiben, genutzte Mandate laufen als Folgelastschrift weiter | ja | `body` |

## 9.18 Buchhaltung (`ledger`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getLedgerAccounts` | `GET /ledger/accounts` | Kontenplan |  |  |
| `postLedgerAccounts` | `POST /ledger/accounts` | Konto anlegen | ja | `body` |
| `patchLedgerAccountsId` | `PATCH /ledger/accounts/{id}` | Konto ändern, ausblenden oder stilllegen (benutzte Konten werden nie gelöscht) | ja | `id`, `body` |
| `getLedgerTaxRates` | `GET /ledger/tax-rates` | Steuersätze (mit Gültigkeit) |  |  |
| `postLedgerTaxRates` | `POST /ledger/tax-rates` | Eigenen Steuersatz anlegen (mit Gültigkeit und Steuerkonten) | ja | `body` |
| `patchLedgerTaxRatesId` | `PATCH /ledger/tax-rates/{id}` | Gültigkeit eines Steuersatzes beenden oder verlängern (der Satz selbst bleibt) | ja | `id`, `body` |
| `getLedgerCostCenters` | `GET /ledger/cost-centers` | Kostenstellen |  |  |
| `postLedgerCostCenters` | `POST /ledger/cost-centers` | Kostenstelle anlegen | ja | `body` |
| `getLedgerSettings` | `GET /ledger/settings` | Buchhaltungs-Einstellungen: Zuordnung der Zahlungen, Sperrdatum, Beginn des Wirtschaftsjahres |  |  |
| `patchLedgerSettings` | `PATCH /ledger/settings` | Einstellungen ändern: auf welche Konten Zahlungen gebucht werden, in welchem Monat das Wirtschaftsjahr beginnt | ja | `body` |
| `postLedgerLock` | `POST /ledger/lock` | Sperrdatum setzen (GoBD): danach keine Buchung und keine Zahlung mit früherem Datum. Zurücksetzen nur mit Bestätigung und Begründung. | ja | `body` |
| `getLedgerEntries` | `GET /ledger/entries` | Journal (Zahlungen werden vorher automatisch gebucht) |  | `from`, `to` |
| `postLedgerBookings` | `POST /ledger/bookings` | Einnahme, Ausgabe oder Umbuchung zwischen eigenen Konten buchen (auch mit mehreren Steuersätzen) | ja | `body` |
| `postLedgerEntriesIdReverse` | `POST /ledger/entries/{id}/reverse` | Buchung stornieren (Gegenbuchung; das Original bleibt unverändert) | ja | `id`, `body` |
| `getLedgerOpeningBalances` | `GET /ledger/opening-balances` | Anfangsbestände je Geldkonto (Kasse, Bank) |  |  |
| `postLedgerOpeningBalances` | `POST /ledger/opening-balances` | Anfangsbestand eines Geldkontos buchen (gegen 9000 Saldenvorträge, keine Einnahme); einmal je Konto, Korrektur per Storno | ja | `body` |
| `getLedgerReportsEuer` | `GET /ledger/reports/euer` | Einnahmen-Überschuss-Rechnung nach Sphären (netto, mit Umsatzsteuer und Vorsteuer) |  | `from`, `to` |
| `getLedgerReportsBalances` | `GET /ledger/reports/balances` | Summen und Salden je Konto (Anfangsbestand, Soll, Haben, Endbestand) |  | `from`, `to` |
| `getLedgerReportsTreasurerPdf` | `GET /ledger/reports/treasurer.pdf` | Kassenbericht für die Mitgliederversammlung: Bestände je Geldkonto, Einnahmen und Ausgaben nach Sphären und Konten für das Wirtschaftsjahr, das im Jahr `year` beginnt |  | `year` |
| `getLedgerDatevSettings` | `GET /ledger/datev-settings` | DATEV-Kopfdaten (Beraternummer, Mandantennummer, Kontenlänge, Wirtschaftsjahr) |  |  |
| `putLedgerDatevSettings` | `PUT /ledger/datev-settings` | DATEV-Kopfdaten speichern (das Wirtschaftsjahr gehört zu den Buchhaltungs-Einstellungen) | ja | `body` |
| `getLedgerExports` | `GET /ledger/exports` | Bisherige DATEV-Exporte |  |  |
| `postLedgerExportsDatev` | `POST /ledger/exports/datev` | DATEV-Buchungsstapel (EXTF 700) als ZIP erzeugen: neue Buchungen seit dem letzten Export oder alle eines Zeitraums | ja | `body` |
| `getLedgerExportsIdFile` | `GET /ledger/exports/{id}/file` | DATEV-Export herunterladen (immer dieselben Bytes) |  | `id` |
| `getLedgerExportsZ3` | `GET /ledger/exports/z3` | Datenträgerüberlassung für die Betriebsprüfung (GoBD Z3, Beschreibungsstandard): index.xml und CSV-Tabellen eines Wirtschaftsjahres (beginnend im Jahr `year`); jeder Abruf wird protokolliert |  | `year` |
| `getLedgerAccountsCsv` | `GET /ledger/accounts.csv` | Kontenplan als CSV (Konto, Bezeichnung, Art, Sphäre, DATEV-Konto, aktiv, ausgeblendet) |  |  |
| `postLedgerAccountsImportPreview` | `POST /ledger/accounts/import/preview` | Kontenplan-Import probelaufen lassen (schreibt nichts) | ja | `body` |
| `postLedgerAccountsImport` | `POST /ledger/accounts/import` | Kontenplan importieren, wie im Probelauf gezeigt (löscht nie, ändert keine Kontoart) | ja | `body` |
| `postLedgerImportsDatevPreview` | `POST /ledger/imports/datev/preview` | DATEV-Buchungsstapel (Saldenvortrag, laufendes Jahr) probelaufen lassen (schreibt nichts) | ja | `body` |
| `postLedgerImportsDatev` | `POST /ledger/imports/datev` | DATEV-Buchungsstapel buchen, wie im Probelauf gezeigt (Zeilen mit Fehlern und schon importierte werden übersprungen) | ja | `body` |
| `getLedgerImports` | `GET /ledger/imports` | Bisherige DATEV-Importe |  |  |
| `postLedgerImportsIdRollback` | `POST /ledger/imports/{id}/rollback` | DATEV-Import zurücknehmen: storniert jede Buchung des Imports auf ihr Datum (nur solange keine im abgeschlossenen Zeitraum liegt) | ja | `id`, `body` |
| `getReceipts` | `GET /receipts` | Eingangsbelege |  |  |
| `postReceipts` | `POST /receipts` | Eingangsbeleg erfassen (offen; mit `pay` gleich bezahlt und gebucht); warnt bei gleicher Nummer oder Datei | ja | `body` |
| `getExpenseClaims` | `GET /expense-claims` | Eingereichte Auslagen von Mitgliedern (offene zuerst) |  |  |
| `getExpenseClaimsIdFile` | `GET /expense-claims/{id}/file` | Beleg einer Auslage ansehen |  | `id` |
| `postExpenseClaimsIdApprove` | `POST /expense-claims/{id}/approve` | Auslage annehmen: wird ein offener Beleg (Erstattung danach wie jeder Beleg bezahlen) | ja | `id`, `body` |
| `postExpenseClaimsIdReject` | `POST /expense-claims/{id}/reject` | Auslage ablehnen (mit Begründung für das Mitglied) | ja | `id`, `body` |
| `putReceiptsId` | `PUT /receipts/{id}` | Offenen Beleg ändern (bezahlte Belege sind gebucht und fest) | ja | `id`, `body` |
| `postReceiptsSelfIssued` | `POST /receipts/self-issued` | Eigenbeleg für eine Ausgabe ohne fremden Beleg (PDF wird erzeugt und aufbewahrt) | ja | `body` |
| `postReceiptsIdPay` | `POST /receipts/{id}/pay` | Beleg als bezahlt buchen (Ausgabe am Zahltag, Zufluss-/Abflussprinzip) | ja | `id`, `body` |
| `postReceiptsIdVoid` | `POST /receipts/{id}/void` | Beleg ungültig machen; eine Zahlung dazu wird storniert (Gegenbuchung heute) | ja | `id`, `body` |
| `getReceiptsIdFile` | `GET /receipts/{id}/file` | Belegdatei (unverändert, wie hochgeladen) |  | `id` |
| `getLedgerCashBook` | `GET /ledger/cash-book` | Kassenbuch eines Geldkontos: chronologisch, nummeriert, mit laufendem Bestand |  | `accountId`, `from`, `to` |
| `getLedgerCashBookPdf` | `GET /ledger/cash-book.pdf` | Kassenbuch als PDF |  | `accountId`, `from`, `to` |
| `getAllowances` | `GET /allowances` | Übungsleiter- und Ehrenamtspauschalen eines Jahres je Person: gezahlt, anderweitig erklärt, Grenze, Rest |  | `year` |
| `postAllowancesPayments` | `POST /allowances/payments` | Pauschale festhalten (die Auszahlung selbst wird wie jede Ausgabe gebucht); warnt, wenn die steuerfreie Grenze überschritten wird | ja | `body` |
| `deleteAllowancesPaymentsId` | `DELETE /allowances/payments/{id}` | Falsch erfasste Pauschale ungültig machen (sie bleibt als Nachweis erhalten und zählt nicht mehr) | ja | `id`, `body` |
| `putAllowancesDeclarations` | `PUT /allowances/declarations` | Erklärung der Person: im Jahr schon anderweitig genutzter Teil der Pauschale | ja | `body` |
| `getLedgerBudget` | `GET /ledger/budget` | Haushaltsplan eines Wirtschaftsjahres (beginnend im Jahr `year`): Plan und Ist je Einnahmen- und Ausgabenkonto (netto) |  | `year` |
| `putLedgerBudget` | `PUT /ledger/budget` | Planwerte setzen (null entfernt den Plan für das Konto) | ja | `body` |

## 9.19 Spenden (`donations`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getDonationsSettings` | `GET /donations/settings` | Angaben zur Steuerbegünstigung für Zuwendungsbestätigungen |  |  |
| `putDonationsSettings` | `PUT /donations/settings` | Angaben zur Steuerbegünstigung speichern | ja | `body` |
| `getDonations` | `GET /donations` | Spenden eines Jahres mit Bestätigungsstand |  | `year` |
| `postDonations` | `POST /donations` | Spende erfassen: Geld (auf Wunsch gleich ins Journal buchen) oder Sache (mit Wert, Beschreibung und Herkunft) | ja | `body` |
| `postDonationsIdVoid` | `POST /donations/{id}/void` | Falsch erfasste Spende ungültig machen (ohne gültige Bestätigung); eine Buchung dazu wird storniert | ja | `id`, `body` |
| `getDonationsDonors` | `GET /donations/donors` | Spender:innen suchen: frühere Spender:innen und Mitglieder |  | `q` |
| `getDonationReceipts` | `GET /donation-receipts` | Ausgestellte Zuwendungsbestätigungen (ausgestellt im Jahr oder im Folgejahr) |  | `year` |
| `postDonationReceipts` | `POST /donation-receipts` | Zuwendungsbestätigung ausstellen (eine Spende: Einzel-, mehrere: Sammelbestätigung) | ja | `body` |
| `postDonationReceiptsSend` | `POST /donation-receipts/send` | Zuwendungsbestätigungen per E-Mail mit PDF verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet | ja | `body` |
| `postDonationReceiptsLettersPdf` | `POST /donation-receipts/letters.pdf` | Zuwendungsbestätigungen als ein PDF zum Drucken (nach Postleitzahl, für Duplexdruck) | ja | `body` |
| `postDonationReceiptsAnnual` | `POST /donation-receipts/annual` | Jahresbestätigungen: für jede Person mit unbestätigten Spenden des Jahres eine Bestätigung | ja | `body` |
| `getDonationReceiptsIdPdf` | `GET /donation-receipts/{id}/pdf` | PDF der Zuwendungsbestätigung (immer dieselben Bytes) |  | `id` |
| `postDonationReceiptsIdCancel` | `POST /donation-receipts/{id}/cancel` | Bestätigung stornieren (z. B. falsche Angaben); die Spenden lassen sich danach neu bestätigen | ja | `id`, `body` |

## 9.20 Datenschutz (`privacy`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPersonsIdPrivacy` | `GET /persons/{id}/privacy` | Datenschutz einer Person: Einwilligungen, Löschsperre, was eine Anonymisierung verhindert |  | `id` |
| `postPersonsIdConsents` | `POST /persons/{id}/consents` | Einwilligung erfassen (ersetzt keine laufende für denselben Zweck) | ja | `id`, `body` |
| `postConsentsIdWithdraw` | `POST /consents/{id}/withdraw` | Einwilligung widerrufen (Zeitpunkt und Weg werden gespeichert) | ja | `id`, `body` |
| `putPersonsIdLegalHold` | `PUT /persons/{id}/legal-hold` | Löschsperre setzen oder aufheben (blockiert Anonymisierung) | ja | `id`, `body` |
| `postPersonsIdAnonymise` | `POST /persons/{id}/anonymise` | Person anonymisieren (endgültig; Rechnungen und Buchungen behalten ihre Angaben bis zum Ende ihrer Aufbewahrung) | ja | `id`, `body` |
| `getPersonsIdExport` | `GET /persons/{id}/export` | Auskunft nach Art. 15 DSGVO: ZIP mit daten.json und auskunft.pdf; der Abruf wird protokolliert |  | `id` |
| `getPrivacyReview` | `GET /privacy/review` | Ehemalige, deren Austritt länger als die Löschfrist zurückliegt (zur Prüfung, nichts wird ohne Klick gelöscht) |  |  |
| `putPrivacySettings` | `PUT /privacy/settings` | Löschfrist nach Austritt (Monate) | ja | `body` |

## 9.21 Kontakte (`contacts`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getContacts` | `GET /contacts` | Externe Kontakte |  |  |
| `postContacts` | `POST /contacts` | Kontakt anlegen | ja | `body` |
| `getContactsId` | `GET /contacts/{id}` | Kontakt mit ETag für If-Match |  | `id` |
| `patchContactsId` | `PATCH /contacts/{id}` | Kontakt bearbeiten (If-Match erforderlich) | ja | `id`, `body` |
| `postContactsImport` | `POST /contacts/import` | Kontakte gesammelt anlegen | ja | `body` |
| `getContactsIdHistory` | `GET /contacts/{id}/history` | Rechnungen und E-Mails zum Kontakt |  | `id` |

## 9.22 Führungszeugnisse (`proofs`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getPoliceChecks` | `GET /police-checks` | Erweiterte Führungszeugnisse (§ 72a SGB VIII): alle, die eines brauchen oder eines vorgelegt haben, mit Status |  |  |
| `getPoliceChecksSettings` | `GET /police-checks/settings` | Gültigkeit eines Führungszeugnisses und Text des Bestätigungsschreibens |  |  |
| `putPoliceChecksSettings` | `PUT /police-checks/settings` | Gültigkeit (gilt für neue Einsichten) und Text des Bestätigungsschreibens ändern; letterTemplate null setzt ihn auf den Standard zurück | ja | `body` |
| `getMembersIdPoliceChecks` | `GET /members/{id}/police-checks` | Führungszeugnis-Einsichten eines Mitglieds, Status und welche Gruppen es verlangen |  | `id` |
| `postMembersIdPoliceChecks` | `POST /members/{id}/police-checks` | Einsicht in ein erweitertes Führungszeugnis festhalten (nur Datum, Prüfer:in, Eintrag ja/nein, Frist; keine Kopie) | ja | `id`, `body` |
| `deleteMembersIdPoliceChecksCheckId` | `DELETE /members/{id}/police-checks/{checkId}` | Einsicht löschen (etwa nach einem Tippfehler) | ja | `id`, `checkId` |
| `postMembersIdPoliceChecksLetterPdf` | `POST /members/{id}/police-checks/letter.pdf` | Bestätigungsschreiben für ein Mitglied: Aufforderung nach § 30a Abs. 2 BZRG und Nachweis für die Gebührenbefreiung | ja | `id`, `body` |
| `postPoliceChecksLettersPdf` | `POST /police-checks/letters.pdf` | Bestätigungsschreiben für mehrere Mitglieder in einem PDF, nach Postleitzahl sortiert | ja | `body` |
| `postPoliceChecksLettersSend` | `POST /police-checks/letters/send` | Bestätigungsschreiben per E-Mail verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet | ja | `body` |
| `postPoliceChecksSampleLetterPdf` | `POST /police-checks/sample-letter.pdf` | Muster-Bestätigungsschreiben (PDF) zum Prüfen von Text, Platzhaltern und Unterschrift — ohne Protokolleintrag | ja | `body` |

## 9.23 Aufgaben (`tasks`)

| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |
|---|---|---|---|---|
| `getTasks` | `GET /tasks` | Aufgaben: offen (Standard), meine oder erledigt |  |  |
| `postTasks` | `POST /tasks` | Aufgabe anlegen (die zugewiesene Person oder jeder Zugang der Gruppe bekommt eine E-Mail) | ja | `body` |
| `getTasksAssignees` | `GET /tasks/assignees` | Wem eine Aufgabe gegeben werden kann (aktive Zugänge) |  |  |
| `getTasksGroups` | `GET /tasks/groups` | Gruppen, an die eine Aufgabe gehen kann, mit der Zahl der zuständigen Zugänge (Zugang und Mitglied sind über die E-Mail-Adresse verbunden) |  |  |
| `patchTasksId` | `PATCH /tasks/{id}` | Aufgabe ändern, zuweisen oder erledigen | ja | `id`, `body` |
| `deleteTasksId` | `DELETE /tasks/{id}` | Aufgabe löschen (Person, die sie angelegt hat, oder Verwaltung) | ja | `id` |
