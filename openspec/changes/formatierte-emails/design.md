## Context
Freier Versand und Vorlagen verwenden bisher Klartext. Fachliche Versandwege übernehmen dieselben Vorlagen.
## Decisions
Der MIT-lizenzierte Tiptap-Editor kapselt Auswahl, Einfügen und Tastaturbedienung. HTML ist optional. Der Server übernimmt nur semantische E-Mail-Elemente und absolute HTTP-, HTTPS- oder Mailto-Links, erzeugt Klartext aus der bereinigten Fassung und setzt Variablen in Textknoten ein. Die URL-Platzhalter `link` und `portal` werden im Fließtext verlinkt und können ein vollständiges Linkziel bilden. Der Server prüft das eingesetzte Ziel mit derselben Positivliste. Vorschau und Versand teilen den Renderer. Personalisierte Vorschauen erfordern Schreibrecht für Kommunikation und den passenden Mitgliederscope. Die Beispielvorschau steht auch mit Schreibrecht für Einstellungen zur Verfügung.
## Risks / Trade-offs
Abstände und Schriftbild variieren zwischen Mailprogrammen. Bilder, externe Stile und beliebige Schriftgrößen sind außerhalb des Umfangs.
