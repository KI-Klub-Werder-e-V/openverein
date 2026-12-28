import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chapterFiles, chapters, numberAnchor, rewriteLink, slug } from '../scripts/anleitung.ts';
import { HELP, helpFor } from '../src/web/lib/help.ts';

const all = chapters();
const idsOf = (html: string) => new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!));

describe('Anker', () => {
  it('schreibt Überschriften so, wie GitHub sie verlinkt', () => {
    expect(slug('6. E-Mail einrichten und testen')).toBe('6-e-mail-einrichten-und-testen');
    expect(slug('4.6 Eingangsrechnungen (Belege) und Zahlungsausgänge')).toBe('46-eingangsrechnungen-belege-und-zahlungsausgänge');
  });

  it('vergibt in jedem Kapitel jede ID nur einmal', () => {
    for (const c of all) {
      const ids = [...c.html.matchAll(/<h[1-6] id="([^"]+)"/g)].map((m) => m[1]!);
      expect(new Set(ids).size, `Kapitel ${c.number}`).toBe(ids.length);
    }
  });

  it('nimmt die Abschnittsnummer als zweiten Anker', () => {
    expect(numberAnchor('4.5 Bewegungen ohne Rechnung')).toEqual({ number: '4.5', anchor: '4-5' });
    expect(numberAnchor('1. Mitglieder')).toEqual({ number: '1', anchor: '1' });
    expect(numberAnchor('Kurz nachschlagen')).toBeNull();
  });
});

describe('Links', () => {
  it('führt von Kapitel zu Kapitel in der App', () => {
    expect(rewriteLink('03-beitraege-und-rechnungen.md')).toEqual({ href: '/hilfe/3', external: false });
    expect(rewriteLink('04-bank-und-sepa.md#43-kontoauszug-einlesen')).toEqual({ href: '/hilfe/4#43-kontoauszug-einlesen', external: false });
    expect(rewriteLink('README.md')).toEqual({ href: '/hilfe', external: false });
  });

  it('führt bei anderen Dateien des Projekts in den Quellcode', () => {
    expect(rewriteLink('../operations.md').href).toMatch(/\/blob\/main\/docs\/operations\.md$/);
    expect(rewriteLink('../operations.md').external).toBe(true);
  });

  it('lässt Anker auf der Seite und fremde Adressen in Ruhe', () => {
    expect(rewriteLink('#sonderfälle')).toEqual({ href: '#sonderfälle', external: false });
    expect(rewriteLink('https://capacitorjs.com').external).toBe(true);
  });
});

describe('Kapitel', () => {
  it('nimmt Kapitel mit zweistelliger Nummer in der richtigen Reihenfolge', () => {
    const root = mkdtempSync(join(tmpdir(), 'anleitung-'));
    mkdirSync(join(root, 'docs/anleitung'), { recursive: true });
    for (const f of ['10-zehn.md', '02-zwei.md', '09-neun.md', 'README.md', 'openverein-komplett.md']) writeFileSync(join(root, 'docs/anleitung', f), '# x\n');
    expect(chapterFiles(root)).toEqual([{ file: '02-zwei.md', number: 2 }, { file: '09-neun.md', number: 9 }, { file: '10-zehn.md', number: 10 }]);
    expect(rewriteLink('10-zehn.md#101-a')).toEqual({ href: '/hilfe/10#101-a', external: false });
  });

  it('übersetzt alle Kapitel mit Abschnitten und Tabellen', () => {
    expect(all.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const c of all) {
      expect(c.title.length, `Kapitel ${c.number}`).toBeGreaterThan(5);
      expect(c.sections.length, `Kapitel ${c.number}`).toBeGreaterThan(3);
      expect(c.html).toContain('<h2 id=');
    }
    expect(all.find((c) => c.number === 4)!.html).toContain('<table>');
  });

  it('lässt kein HTML aus dem Text wirken', () => {
    const html = chapters().map((c) => c.html).join('');
    // The manual writes placeholders like <id>; they must stay readable, not become tags.
    expect(html).not.toMatch(/<(script|iframe|id)\b/);
    expect(html).toContain('&lt;id&gt;');
  });

  it('verweist nur auf Anker, die es im Kapitel gibt', () => {
    for (const c of all) {
      const ids = idsOf(c.html);
      for (const [, anchor] of c.html.matchAll(/href="#([^"]+)"/g)) {
        expect(ids, `Kapitel ${c.number} verweist auf #${anchor}`).toContain(decodeURIComponent(anchor!));
      }
    }
  });
});

describe('Hilfe zur Seite', () => {
  it('kennt für jeden Eintrag einen Anker, den es wirklich gibt', () => {
    for (const [path, target] of Object.entries(HELP)) {
      const chapter = all.find((c) => c.number === target.chapter);
      expect(chapter, `${path}: Kapitel ${target.chapter}`).toBeDefined();
      if (target.anchor) expect(idsOf(chapter!.html), `${path} → ${target.anchor}`).toContain(target.anchor);
    }
  });

  it('nimmt den längsten passenden Pfad', () => {
    expect(helpFor('/beitraege/laeufe/abc-123')).toBe('/hilfe/3?zu=4');
    expect(helpFor('/mitglieder/42')).toBe('/hilfe/2?zu=1');
    expect(helpFor('/bank/abgleich')).toBe('/hilfe/4?zu=4-4');
  });

  it('führt ohne hinterlegten Abschnitt ins Inhaltsverzeichnis', () => {
    expect(helpFor('/')).toBe('/hilfe');
    expect(helpFor('/etwas-neues')).toBe('/hilfe');
  });
});
