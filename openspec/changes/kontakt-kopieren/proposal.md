## Why

E-Mail-Adresse und Telefonnummer eines Mitglieds stehen in der Mitgliederansicht als Text mit Stift zum Bearbeiten. Wer sie in ein anderes Programm übernehmen will (Mailprogramm, Messenger, Telefonbuch), muss den Text erst markieren. Ein kleiner Knopf dahinter spart das.

## What Changes

- Hinter E-Mail und Telefon in den Stammdaten der Mitgliederansicht steht ein kleiner Knopf, der den Wert in die Zwischenablage kopiert. Er erscheint nur, wenn ein Wert da ist, auch für Lesende ohne Schreibrecht.
- Nach dem Klick wechselt das Symbol für zwei Sekunden auf einen Haken, und „E-Mail kopiert.“ bzw. „Telefon kopiert.“ wird als Statusmeldung vorgelesen.
- Die Telefonnummer wird so kopiert, wie sie dasteht, nicht die für `tel:` bereinigte Fassung.
- Ohne Zwischenablage (reines HTTP im Vereinsnetz, Berechtigung verweigert) steht „Kopieren geht hier nicht. Markier den Text und kopier ihn selbst.“ da.
- Neuer Baustein `CopyButton`. Nur Oberfläche: keine neue Route, keine Migration.

Nicht enthalten: weitere Stellen (Anträge, Erziehungsberechtigte, Portal) und der Umbau der Demo-Startseite auf den neuen Baustein.

## Capabilities

### Modified Capabilities
- `members`: Kontaktdaten in der Mitgliederansicht lassen sich kopieren.

## Impact

- `src/web/components/CopyButton.tsx` (neu), `src/web/components/MemberSheet.tsx`, `src/web/styles/app.css`
- `e2e/87-copy-contact.spec.ts` (neu)
