## 1. Daten und API

- [x] 1.1 Migration `0153_receipt_machine_notice.sql`
- [x] 1.2 `machineNotifiedOn` in `donationSettings`, Pflicht bei jedem Speichern (`null` = nicht angezeigt)
- [x] 1.3 `GET`/`PUT /donations/settings` lesen und schreiben es

## 2. Die Bestätigung

- [x] 2.1 `renderReceiptPdf` druckt Unterschrift über die Zeile und den Hinweis darunter
- [x] 2.2 Nur bei Anzeige **und** hinterlegter Unterschrift
- [x] 2.3 Nie bei Sachzuwendungen und Aufwandsspenden (R 10b.1 Abs. 4 Satz 3)

## 3. Oberfläche und Anleitung

- [x] 3.1 Feld in Spenden → Einstellungen mit Erklärung
- [x] 3.2 Hinweis, wenn das Datum steht, aber keine Unterschrift hinterlegt ist
- [x] 3.3 Anleitung Kapitel 5

## 4. Prüfen

- [x] 4.1 Test: ohne Anzeige unverändert, mit Anzeige größer, Sachspende unverändert
- [x] 4.2 Bestätigung gerendert und angesehen
- [x] 4.3 Test: Aufwandsspende bleibt ohne Unterschrift
- [x] 4.4 Test: Anzeigedatum aus der Zukunft wird abgewiesen

## 5. Nach der Prüfung ergänzt

- [x] 5.1 Anzeigedatum in der Zukunft abweisen (es stünde sonst auf jeder Bestätigung)
- [x] 5.2 Anzeigedatum ins Protokoll, alter und neuer Wert
- [x] 5.3 Hinweis im Feld: hinterlegt sein muss die Unterschrift der Person, die als Unterzeichner steht

## 6. Name gehört zur Unterschrift (Review von `selbstmacher`)

- [x] 6.1 Spalte `organization.signature_signer` (Migration `0153`), ein neues Bild oder Löschen leert sie
- [x] 6.2 `PUT /organization/signature/signer`, Protokoll, 409 ohne Unterschrift
- [x] 6.3 Aufdruck nur mit Anzeige, Unterschrift **und** Name; gedruckt wird der hinterlegte Name
- [x] 6.4 Oberfläche: Name unter der Unterschrift, Hinweis in Spenden → Einstellungen
- [x] 6.5 Tests: ohne Namen kein Aufdruck, neues Bild löscht den Namen, Feld beim Speichern Pflicht
