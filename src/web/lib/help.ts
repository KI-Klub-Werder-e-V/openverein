// Which part of the manual belongs to which page. The anchors are the section numbers from the
// headings ("4.5" → "4-5"); sections without a number are reached by their slug.
// tests/anleitung.test.ts checks that every anchor here really exists in its chapter.

export interface HelpTarget {
  chapter: number;
  anchor?: string;
}

/** Longest matching path wins, so /mitglieder/42 lands on the chapter about members. */
export const HELP: Record<string, HelpTarget> = {
  '/aufgaben': { chapter: 2, anchor: '7-2' },

  '/mitglieder': { chapter: 2, anchor: '1' },
  '/mitglieder/haushalte': { chapter: 2, anchor: '1-9' },
  '/mitglieder/dubletten': { chapter: 2, anchor: '1-8' },
  '/mitglieder/profile': { chapter: 2, anchor: '7-4' },
  '/mitglieder/bestandserhebung': { chapter: 2, anchor: '2-3' },
  '/mitglieder/ehrungen': { chapter: 2, anchor: '2-3' },
  '/mitglieder/arbeitsstunden': { chapter: 2, anchor: '2-3' },
  '/antraege': { chapter: 2, anchor: '3-2' },
  '/gruppen': { chapter: 2, anchor: '2' },
  '/fuehrungszeugnisse': { chapter: 2, anchor: '10' },
  '/termine': { chapter: 2, anchor: '4' },
  '/versammlungen': { chapter: 2, anchor: '7-3' },
  '/kommunikation': { chapter: 2, anchor: '5' },
  '/kommunikation/umfragen': { chapter: 2, anchor: '7-1' },
  '/dokumente': { chapter: 2, anchor: '6' },
  '/dokumente/inventar': { chapter: 2, anchor: '6-3' },

  '/beitraege': { chapter: 3, anchor: '1' },
  '/beitraege/laeufe': { chapter: 3, anchor: '4' },
  '/rechnungen': { chapter: 3, anchor: '5' },
  '/rechnungen/angebote': { chapter: 3, anchor: '6' },
  '/rechnungen/artikel': { chapter: 3, anchor: 'artikelkatalog' },
  '/rechnungen/mahnwesen': { chapter: 3, anchor: '9' },

  '/bank': { chapter: 4, anchor: '4-2' },
  '/bank/abgleich': { chapter: 4, anchor: '4-4' },
  '/bank/lastschriften': { chapter: 4, anchor: '4-7' },
  '/bank/regeln': { chapter: 4, anchor: 'regeln-für-wiederkehrende-umsätze' },

  '/buchhaltung': { chapter: 5, anchor: '5-5' },
  '/buchhaltung/euer': { chapter: 5, anchor: '5-12' },
  '/buchhaltung/konten': { chapter: 5, anchor: '5-3' },
  '/buchhaltung/einstellungen': { chapter: 5, anchor: '5-4' },
  '/buchhaltung/belege': { chapter: 5, anchor: '5-7' },
  '/buchhaltung/kassenbuch': { chapter: 5, anchor: '5-8' },
  '/buchhaltung/pauschalen': { chapter: 5, anchor: '5-10' },
  '/buchhaltung/haushaltsplan': { chapter: 5, anchor: '5-11' },
  '/buchhaltung/export': { chapter: 5, anchor: '5-14' },
  '/buchhaltung/import': { chapter: 5, anchor: '5-15' },
  '/spenden': { chapter: 5, anchor: '5-13' },
  '/spenden/bestaetigungen': { chapter: 5, anchor: 'zuwendungsbestätigung-ausstellen' },
  '/spenden/einstellungen': { chapter: 5, anchor: '5-13' },

  '/einstellungen': { chapter: 1, anchor: '5' },
  '/einstellungen/sicherheit': { chapter: 1, anchor: '4' },
  '/einstellungen/email': { chapter: 1, anchor: '6' },
  '/einstellungen/aufnahme': { chapter: 2, anchor: '3-1' },
  '/einstellungen/felder': { chapter: 2, anchor: '1-4' },
  '/einstellungen/profile': { chapter: 2, anchor: '7-4' },
  '/einstellungen/datenschutz': { chapter: 2, anchor: '9' },
  '/einstellungen/import': { chapter: 1, anchor: '8' },
  '/einstellungen/zugaenge': { chapter: 1, anchor: '10-2' },
  '/einstellungen/rollen': { chapter: 1, anchor: '10-6' },
  '/einstellungen/api': { chapter: 6, anchor: 'welches-token' },
  '/einstellungen/agenten': { chapter: 6, anchor: 'weg-b-die-ki-mit-deinem-verein-verbinden-mcp' },
  '/einstellungen/webhooks': { chapter: 6, anchor: 'webhooks' },
  '/einstellungen/export': { chapter: 5, anchor: 'gesamtexport-alles-auch-alle-dateien' },
  '/einstellungen/protokoll': { chapter: 1, anchor: '10-10' },
};

/** The help address for a page: its own section if there is one, otherwise the table of contents. */
export function helpFor(pathname: string): string {
  const hit = Object.keys(HELP)
    .filter((p) => pathname === p || pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];
  if (!hit) return '/hilfe';
  const { chapter, anchor } = HELP[hit]!;
  return `/hilfe/${chapter}${anchor ? `?zu=${encodeURIComponent(anchor)}` : ''}`;
}
