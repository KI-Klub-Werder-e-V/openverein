## Context
Freier Versand und Vorlagen verwenden bisher Klartext. Fachliche Versandwege übernehmen dieselben Vorlagen.
## Decisions
Der MIT-lizenzierte Tiptap-Editor kapselt Auswahl, Einfügen und Tastaturbedienung. HTML ist optional. Der Server übernimmt nur semantische E-Mail-Elemente und absolute HTTP-, HTTPS- oder Mailto-Links, erzeugt Klartext aus der bereinigten Fassung und setzt Variablen in Textknoten ein. Vorschau und Versand teilen den Renderer.
## Risks / Trade-offs
Abstände und Schriftbild variieren zwischen Mailprogrammen. Bilder, externe Stile und beliebige Schriftgrößen sind außerhalb des Umfangs.
