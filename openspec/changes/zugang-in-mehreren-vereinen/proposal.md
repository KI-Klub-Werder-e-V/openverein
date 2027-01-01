## Warum

Auf einer Installation mit mehreren Vereinen kann eine E-Mail-Adresse bisher nur in einem Verein ein Zugang sein. Wer in zwei Vereinen die Kasse führt oder als Steuerberater:in mehrere Vereine betreut, braucht dafür eine zweite Adresse, und der Betreiber erfährt beim Anlegen mit „email-taken“, dass die Adresse anderswo schon vorkommt.

## Was sich ändert

- Eine Adresse ist je Verein eindeutig, nicht mehr je Installation (Migration 0163).
- Anmeldung, zweiter Faktor, Passkey, Passwort-Reset und Einladung gelten nur im Verein, unter dessen Hostnamen die Anfrage ankommt. Unter einem Hostnamen ohne Verein antworten sie wie bei falschem Passwort, unbekannter Adresse oder ungültigem Link.
- Die Betreiber-API lehnt eine Admin-Adresse nicht mehr ab, die in einem anderen Verein schon vorkommt.
- Eine Sitzung gilt nur noch unter dem Hostnamen ihres Vereins. Bisher nahm der Server das Cookie eines Vereins auch unter dem Hostnamen eines anderen an. Browser schicken es dort nicht hin, ein kopiertes Cookie ging aber.

## Bewusst nicht

- Keine gemeinsame Identität: Jeder Zugang hat sein eigenes Passwort, seinen eigenen zweiten Faktor, eigene Sitzungen und eigene Sperren. Wer in zwei Vereinen arbeitet, richtet beides zweimal ein.
- Kein Umschalter zwischen Vereinen. Man ruft die Adresse des anderen Vereins auf.
- Kein Hinweis an irgendwen, dass eine Adresse auch in einem anderen Verein vorkommt.

## Folgen

- Mit einem Verein je Installation ändert sich nichts.
- Meldest Du Dich im Browser beim falschen Verein an, lautet die Antwort wie bisher „E-Mail oder Passwort stimmen nicht“.
- Gibt es eine Adresse in zwei Vereinen, lässt sich eine ältere Version nicht mehr mit dieser Datenbank betreiben: Ihre Anmeldung sucht ohne Verein. Der Weg zurück führt über das Backup, wie bei `./ovctl update`.
