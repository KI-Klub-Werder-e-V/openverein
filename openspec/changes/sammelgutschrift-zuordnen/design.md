## Context

`autoMatch` ordnet eine Gutschrift in fester Reihenfolge zu. Regel 3 (Sammelgutschrift) verlangt: gleiches Konto, Datei mit mehr als einer Position, Lauf heruntergeladen oder eingereicht, Betrag gleich der Kontrollsumme, Buchungsdatum zwischen Einzugsdatum und zehn Tage danach, alle Positionen offen, genau ein Treffer. `settleItems` begleicht Positionen und bucht nichts, wenn eine Rechnung nicht mehr passt.

## Decisions

- **Wertstellung zählt wie das Buchungsdatum.** Banken buchen Sammelgutschriften teils vorab und legen die Wertstellung auf den Einzugstag. Es genügt, dass eines der beiden Daten im Fenster liegt. Das Fenster selbst bleibt wie es war.
- **Ein Betragsvergleich in einer Funktion** (`fileSettlement`) für automatisch und von Hand. Zugelassen sind Positionen im Zustand „offen“ und „zurückgegeben“; jede andere (beglichen, zurückgezogen) lässt die Datei durchfallen. Mindestens eine Position muss offen sein. Der Betrag muss genau die Summe aller Positionen oder die der offenen sein. So wird nie mehr beglichen, als die Bank gutgeschrieben hat.
- **Zurückgegebene Positionen bleiben unberührt.** Eine nie beglichene Position hat nichts zurückzudrehen. Die Rücklastschrift ist verarbeitet, die Rechnung offen, die Gutschrift deckt nur die beglichenen Positionen. Der Kontostand stimmt rechnerisch, weil die Bank 1.710 € gutgeschrieben und 40 € abgebucht hat und OpenVerein 1.670 € als bezahlt führt.
- **Mehrdeutigkeit bleibt Handarbeit.** Passen zwei Dateien, ordnet die automatische Regel nichts zu. Von Hand wählt die Kassenwart:in die Datei.
- **Handzuordnung nur für Gutschriften** des Kontos der Datei. Rechte wie bei der Rücklastschrift von Hand: Bank schreiben und Rechnungen schreiben. Ein Audit-Ereignis `bank_transaction.collection_assigned` hält Datei und Zahl der Positionen fest; die Zahlungen tragen ihre eigenen Ereignisse. „Zuordnung aufheben“ funktioniert wie bei der automatischen Zuordnung.

## Risks

- Eine Datei mit zurückgegebenen Positionen kann von Hand zugeordnet werden, wenn der Betrag der offenen Positionen passt. Das ist gewollt, aber es gibt keine Prüfung, ob die zurückgegebenen Positionen wirklich schon in der Gutschrift enthalten waren. Der Betrag muss in beiden Fällen auf den Cent stimmen.
