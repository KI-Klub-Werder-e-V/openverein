## Context

`autoMatch` ordnet eine Gutschrift in fester Reihenfolge zu. Regel 3 (Sammelgutschrift) verlangt: gleiches Konto, Datei mit mehr als einer Position, Lauf heruntergeladen oder eingereicht, Betrag gleich der Kontrollsumme, Buchungsdatum zwischen Einzugsdatum und zehn Tage danach, alle Positionen offen, genau ein Treffer. `settleItems` begleicht Positionen und bucht nichts, wenn eine Rechnung nicht mehr passt.

## Decisions

- **Wertstellung zählt wie das Buchungsdatum.** Banken buchen Sammelgutschriften teils vorab und legen die Wertstellung auf den Einzugstag. Es genügt, dass eines der beiden Daten im Fenster liegt. Das Fenster selbst bleibt wie es war.
- **Ein Betragsvergleich in einer Funktion** (`fileSettlement`) für automatisch und von Hand. Zugelassen sind Positionen im Zustand „offen“ und „zurückgegeben“; jede andere (beglichen, zurückgezogen) lässt die Datei durchfallen. Mindestens eine Position muss offen sein. Der Betrag muss genau die Summe aller Positionen sein. Eine Gutschrift nur über die offenen Positionen passt nicht: Eine zurückgegebene Position ist immer durch eine eigene Rücklastschrift entstanden, die Bank hätte sie dann zweimal bewegt (abgezogen und abgebucht). Eine Zurückweisung ohne Belastung kennt das Modell nicht; sie bräuchte einen eigenen Zustand mit Nachweis und ist nicht Teil dieser Änderung.
- **Zurückgegebene Positionen bleiben offen, ihre Zahlung wird gebucht und zurückgebucht.** Die Rechnung bleibt offen. Die Zahlung der zurückgegebenen Position steht aber auf der Gutschrift, und ihre Rückbuchung trägt das Datum der Rücklastschrift. Dafür entstehen Zahlungen, die schon zurückgenommen geboren werden. So zeigt jede Periode, was die Bank in ihr bewegt hat, auch wenn die Rücklastschrift vor der Gutschrift verarbeitet wurde und die Gutschrift am 31.12., die Rücklastschrift am 02.01. gebucht ist. Wird die Zuordnung gelöst und neu gemacht, entsteht die Rückbuchung nur einmal.
- **Mehrdeutigkeit bleibt Handarbeit.** Passen zwei Dateien, ordnet die automatische Regel nichts zu. Von Hand wählt die Kassenwart:in die Datei.
- **Handzuordnung nur für Gutschriften** des Kontos der Datei. Rechte wie bei der Rücklastschrift von Hand: Bank schreiben und Rechnungen schreiben. Ein Audit-Ereignis `bank_transaction.collection_assigned` hält Datei und Zahl der Positionen fest; die Zahlungen tragen ihre eigenen Ereignisse. „Zuordnung aufheben“ funktioniert wie bei der automatischen Zuordnung.

## Risks

- Zuordnung von Hand und automatisch gelten gleich: nur der Betrag der ganzen Datei, auf den Cent. Wer eine Gutschrift nur über die übrigen Positionen hat, ordnet sie über die Rechnungen zu.
- Die Dateiliste der Handzuordnung zeigt höchstens 30 Dateien. Dateien ohne offene Position werden vorher herausgefiltert, die Datei mit passender Kontrollsumme steht zuerst.
