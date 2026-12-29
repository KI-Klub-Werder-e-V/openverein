## Context

Tiptap trennt Zeilen durch Absätze oder harte Umbrüche. Das globale Absatzlayout gilt nur im Editor. Vorschau und Versand verwenden renderMail.

## Goals / Non-Goals

Die Zeilen sollen übereinstimmen. Sanitizer, Bedingungen und Platzhalter bleiben erhalten.

## Decisions

Zeilen an der Grenze zur Mailausgabe einheitlich abbilden. Die Höhe nur für die Vorschau im Verfassen-Bereich setzen.

## Risks / Trade-offs

Mailprogramme können Schriften und Zeilenhöhe unterschiedlich darstellen. Browser und lokale SMTP-Zustellung prüfen.

## Ergebnis

Tiptap erzeugt bei Enter benachbarte Absätze. Das App-Stylesheet entfernt deren Außenabstand, die isolierte Vorschau und Mailprogramme verwenden eigene Absatzabstände. Beim Bearbeiten setzt der Editor deshalb zwischen benachbarten Absatzblöcken jeweils einen HTML-Zeilenumbruch. Der Server behält seine Regeln für bestehende HTML-Vorlagen. Bei Klartext bleiben längere Folgen von Umbrüchen erhalten.

Die Grundhöhe der Vorschau nutzt 60 Prozent der dynamischen Fensterhöhe, begrenzt auf 16 bis 60 rem. Über die Mindesthöhe hinaus wächst die Vorschau mit dem Editor bis auf 90 Prozent der Fensterhöhe und schrumpft beim Kürzen wieder. Im schmalen Layout kann die Rasterspalte unter die intrinsische Breite des Editors schrumpfen.

40 gezielte Vitest-Tests einschließlich Mailpit und sieben Playwright-Tests bestanden. Die Prüfung langer Nachrichten umfasst 320 × 568, 360 × 640 und 1280 × 960 Pixel. Typecheck, Lint und Build erfolgreich.
