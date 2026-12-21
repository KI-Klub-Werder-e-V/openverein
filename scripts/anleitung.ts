// Turns docs/anleitung/*.md into the chapters the help page shows.
// Runs while the web client is built (and in the dev server), never in production:
// the image does not contain docs/.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { marked, Renderer, type Tokens } from 'marked';

const DIR = 'docs/anleitung';
const REPO = 'https://github.com/KI-Klub-Werder-e-V/openverein/blob/main';

export interface Section {
  /** The section number as written in the heading, e.g. "4.5"; null for headings without one. */
  number: string | null;
  title: string;
  anchor: string;
}
export interface Chapter {
  number: number;
  title: string;
  html: string;
  sections: Section[];
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The id GitHub gives a heading, so links written as `#6-e-mail-einrichten-und-testen` keep working. */
export function slug(text: string): string {
  // Like GitHub: lower case, punctuation out, spaces to hyphens — but underscores stay (`SMTP_URL`).
  return text
    .toLocaleLowerCase('de')
    .replace(/[^\p{L}\p{N}_\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/** "4.5 Abgleich" → "4-5"; "1. Mitglieder" → "1"; a heading without a number → null. */
export function numberAnchor(text: string): { number: string; anchor: string } | null {
  const m = /^(\d+(?:\.\d+)*)\.?\s/.exec(text);
  return m ? { number: m[1]!, anchor: m[1]!.replace(/\./g, '-') } : null;
}

/** Links inside the manual point at other files; in the app they must point at the app. */
export function rewriteLink(href: string): { href: string; external: boolean } {
  if (/^(https?:|mailto:)/.test(href)) return { href, external: true };
  if (href.startsWith('#')) return { href, external: false };
  const chapter = /^(\d+)-[a-z0-9-]+\.md(#.*)?$/.exec(href);
  if (chapter) return { href: `/hilfe/${Number(chapter[1])}${chapter[2] ?? ''}`, external: false };
  if (href === 'README.md') return { href: '/hilfe', external: false };
  // Everything else is a file of the project: docs/operations.md, ../export-schema.md, deploy/.env.
  const path = href.replace(/^(\.\.\/)+/, '').replace(/^\.\//, '');
  return { href: `${REPO}/${path.startsWith('docs/') ? path : `docs/${path}`}`, external: true };
}

/** Like GitHub: a repeated heading gets "-1", "-2", … so every id in a chapter is unique. */
function uniqueIds(): (id: string) => string {
  const used = new Set<string>();
  return (id) => {
    let candidate = id;
    for (let n = 1; used.has(candidate); n++) candidate = `${id}-${n}`;
    used.add(candidate);
    return candidate;
  };
}

function renderer(sections: Section[]): Renderer {
  const r = new Renderer();
  const unique = uniqueIds();
  r.heading = ({ tokens, depth }: Tokens.Heading) => {
    const text = r.parser.parseInline(tokens);
    const plain = tokens.map((t) => ('text' in t ? String(t.text) : '')).join('');
    const num = numberAnchor(plain);
    const id = unique(slug(plain));
    if (depth === 2) sections.push({ number: num?.number ?? null, title: plain.replace(/^\d+(\.\d+)*\.?\s+/, ''), anchor: num?.anchor ?? id });
    // Two anchors: the GitHub slug for links already written in the manual, the section number for the app.
    const alias = num && num.anchor !== id ? `<a id="${num.anchor}" class="anker" aria-hidden="true"></a>` : '';
    return `<h${depth} id="${id}">${alias}${text}</h${depth}>\n`;
  };
  r.link = ({ href, tokens }: Tokens.Link) => {
    const to = rewriteLink(href);
    const text = r.parser.parseInline(tokens);
    return to.external
      ? `<a href="${escapeHtml(to.href)}" target="_blank" rel="noreferrer">${text}</a>`
      : `<a href="${escapeHtml(to.href)}">${text}</a>`;
  };
  // The manual contains no HTML; anything that looks like a tag stays visible instead of being executed.
  r.html = ({ raw }: Tokens.HTML | Tokens.Tag) => escapeHtml(raw);
  return r;
}

export function renderChapter(markdown: string, number: number): Chapter {
  const sections: Section[] = [];
  const title = /^#\s+(.+)$/m.exec(markdown)?.[1]?.replace(/^\d+\.\s*/, '') ?? `Kapitel ${number}`;
  // The chapter heading is the page title; the body starts after it.
  const body = markdown.replace(/^#\s+.+$/m, '').trimStart();
  const html = marked.parse(body, { renderer: renderer(sections), async: false, gfm: true });
  return { number, title, html, sections };
}

/** The chapter files `NN-name.md` with their number, in chapter order; any number of digits (10-…, 11-…). */
export function chapterFiles(root = '.') {
  return readdirSync(join(root, DIR))
    .flatMap((file) => {
      const m = /^(\d+)-.+\.md$/.exec(file);
      return m ? [{ file, number: Number(m[1]) }] : [];
    })
    .sort((a, b) => a.number - b.number);
}

export function chapters(root = '.'): Chapter[] {
  return chapterFiles(root).map(({ file, number }) => renderChapter(readFileSync(join(root, DIR, file), 'utf8'), number));
}
