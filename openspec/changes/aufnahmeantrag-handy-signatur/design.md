## Context
Die SEPA-Spezifikation lässt die Handyübergabe offen. Formular-Token, Mandatsprüfung und PDF bleiben im bisherigen Absendeweg.

## Goals / Non-Goals
Nur die Unterschrift übertragen. Keine Entwürfe oder Bankdaten auf dem Handy.

## Decisions
Der Formularwechsel würde zwar Polling sparen, bräuchte aber eine sichere Übergabe aller Felder, Wiederherstellung und Koordination zweier Absendewege. Die separate Seite nutzt SignaturePad und die PNG-Prüfung erneut. Das Handy sieht den Mandatstext. Ein Linkfragment enthält nur das Schreibrecht. Der PC holt die Signatur einmalig ab und kann sie verwerfen. Die externe Browseradresse erhält Protokoll, Host und Port des Proxys.

## Risks / Trade-offs
Der begrenzte flüchtige Speicher vermeidet Daten in Backups. Ein Neustart erfordert einen neuen Code. Mehrere API-Prozesse benötigen einen gemeinsamen Speicher. Wer den QR-Code sieht, kann zuerst schreiben, daher Vorschau am PC vor dem Absenden. Im Betrieb HTTPS verwenden.

## Eingabegeräte
Touchpunkte und any-pointer berücksichtigen Hybridgeräte. Ein erkannter Stift kann das Feld auch am Grafiktablett aktivieren. Nur der Finger oder Stift, der einen Strich beginnt, darf ihn fortsetzen und beenden. Das ist eine Bedienregel, kein serverseitiger Gerätenachweis.
