-- R 10b.1 Abs. 4 EStR: a receipt may carry a reproduced signature instead of a handwritten one once the club
-- has told its tax office that it runs a computer-aided procedure. The date of that notice; null = not notified,
-- and then no signature is printed, however one is stored.
alter table organization add column receipt_machine_notified_on date;
-- Whose signature the stored image is. A reproduced signature is printed with this name and no other, so the name
-- cannot belong to somebody else's hand. Replacing or removing the image clears it.
alter table organization add column signature_signer text;
