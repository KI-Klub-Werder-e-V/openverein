## Context

PDFKit erstellt eigenständige Briefe, Formulare und Berichte. Sammeldrucke kombinieren fertige PDFs. Rechnungen werden bisher beim ersten Abruf aus einem Ausstellungssnapshot erzeugt.

## Decisions

- Logo über Vereins-ID, aktuelle Dateireferenz und Dateizweck aus dem Blob-Speicher lesen. Sharp verkleinert die drei akzeptierten Rasterformate im Speicher und erhält Transparenz.
- Den vorhandenen oberen Seitenrand nutzen und das Bild beim Seitenwechsel erneut zeichnen. Textfluss, Formularfelder, Anschriftfenster und Seitengeometrie bleiben erhalten.
- Auf der ersten Rechnungsseite bilden Logo (maximal 52 × 18 mm) und Vereinsname eine rechtsbündige Gruppe mit 4 mm Abstand. Angebote und Folgeseiten verwenden den kompakten Kopf.
- Rechnungen mit hinterlegtem Logo innerhalb der Ausstellungstransaktion rendern und über die vorhandene unveränderliche PDF-Ablage speichern. Der bisherige verzögerte Abruf rendert ausschließlich ohne Logo.
- Gespeicherte PDFs, XML und hochgeladene Dokumente beim Download unverändert ausliefern.

Für Zuwendungsbestätigungen lässt das BMF Briefpapier mit dem Logo der Einrichtung ausdrücklich zu. Das Logo steht oberhalb des Ausstellerfelds. [BMF, Muster für Zuwendungsbestätigungen, Nr. 3](https://lsth.bundesfinanzministerium.de/esth/2025/B-Anhaenge/Anhang-37/I/inhalt.html)

## Risks / Trade-offs

Die Rechnungsausstellung mit Logo übernimmt den Aufwand der bisher verzögerten PDF-Erzeugung. Beschädigte Bildinhalte sollen den Dokumentversand nicht blockieren. Die Integritätsprüfung des Blob-Speichers bleibt wirksam.
