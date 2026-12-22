## Context

`api()` wiederholt eine Anfrage einmal, wenn der Server `step-up-required` meldet und die Oberfläche einen Handler für die Rückfrage registriert hat (`setStepUpHandler`, Dialog `StepUpPrompt`). Mehrere gleichzeitige Anfragen teilen sich eine Rückfrage. `uploadFile` ist ein eigener Abruf, weil der Inhalt ein Datei-Body ist, kein JSON.

## Decisions

- **Dieselbe Logik, nicht eine zweite.** `uploadFile` ruft denselben Handler und dieselbe geteilte Rückfrage auf wie `api()`. Es bleibt bei einer Wiederholung (`retried`), damit eine Schleife unmöglich ist.
- **Der Body ist die Datei selbst.** Eine `File` lässt sich erneut senden, es muss nichts zwischengespeichert werden.
- **Kein Eingriff am Server.** Der Text der Antwort bleibt. Der Dialog nennt Code und Passkey.

## Risks

- Ein künftiger Upload mit Step-up bekommt die Rückfrage automatisch. Das ist gewollt.
