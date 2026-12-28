## Why

Zuwendungsbestätigungen werden heute gedruckt und von Hand unterschrieben. R 10b.1 Abs. 4 EStR erlaubt stattdessen eine maschinell erstellte Bestätigung ohne eigenhändige Unterschrift, sobald der Verein dem Finanzamt die Nutzung eines maschinellen Verfahrens angezeigt hat. Die Richtlinie nennt die eingeblendete oder eingescannte Unterschrift ausdrücklich als Teil dieses Verfahrens — das ist also kein Behelf, sondern der vorgesehene Weg.

Was dabei leicht schiefgeht: Die Unterschrift allein genügt nicht. Die Bestätigung muss zusätzlich die Angabe über die Anzeige an das Finanzamt tragen, und für Sach- und Aufwandsspenden gilt die Erleichterung nach Satz 3 überhaupt nicht. Deshalb koppelt OpenVerein beides: ohne Datum der Anzeige keine Unterschrift, und mit Unterschrift immer der Hinweis.

## What Changes

- Neues Feld „Maschinelles Verfahren angezeigt am" in Spenden → Einstellungen.
- Ist es gesetzt und ist unter Einstellungen → Verein eine Unterschrift hinterlegt, druckt die Bestätigung über Geldzuwendungen diese Unterschrift auf die Zeile und darunter den vorgeschriebenen Hinweis mit dem Datum der Anzeige.
- Sachzuwendungen und Aufwandsspenden bleiben ausgenommen; ihre Bestätigungen werden weiter von Hand unterschrieben.
- Die Einstellungen sagen es, wenn das Datum steht, aber noch keine Unterschrift hinterlegt ist.

## Impact

- `organization.receipt_machine_notified_on` (Migration 0141)
- `donationSettings` um `machineNotifiedOn` erweitert (beim Schreiben weglassbar, dann null)
- `renderReceiptPdf` nimmt `machine` entgegen
- Baut auf der hinterlegten Unterschrift aus `feat/fz-bestaetigung` auf
