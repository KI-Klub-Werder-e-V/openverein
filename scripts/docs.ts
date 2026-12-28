// Writes the AI-readable docs: docs/anleitung/09-werkzeuge.md (from the API), openverein-komplett.md and llms.txt
// (from the chapters). `--check` writes nothing and fails when a file is stale (CI).
import { readFileSync, writeFileSync } from 'node:fs';

// The API description is built in memory; the database is never contacted.
process.env.DATABASE_URL ??= 'postgres://docs@127.0.0.1:1/docs';
const { buildApp } = await import('../src/server/app.ts');
const { createDb } = await import('../src/server/db.ts');
const { toolsFrom, routeAgentMeta } = await import('../src/server/agents/mcp.ts');
const { MODULE_LABEL } = await import('../src/shared/access.ts');
const { chapterFiles } = await import('./anleitung.ts');

const DIR = 'docs/anleitung';
const RAW = 'https://raw.githubusercontent.com/KI-Klub-Werder-e-V/openverein/main';
const AREA: Record<string, string> = { ...MODULE_LABEL, system: 'System', auth: 'Anmeldung', organization: 'Verein', public: 'Öffentlich', access: 'Zugänge und Rollen', agents: 'Agenten', portal: 'Mitgliederportal', applications: 'Aufnahme', privacy: 'Datenschutz', tasks: 'Aufgaben', contacts: 'Kontakte', operator: 'Betrieb' };
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

async function werkzeuge() {
  const db = createDb(process.env.DATABASE_URL!);
  const app = await buildApp(db, { serveWeb: false });
  await app.ready();
  const tools = toolsFrom(app.swagger() as unknown as Parameters<typeof toolsFrom>[0]);
  await app.close();
  await db.destroy();

  const byTag = new Map<string, typeof tools>();
  for (const t of tools) byTag.set(t.tag ?? 'system', [...(byTag.get(t.tag ?? 'system') ?? []), t]);
  const out = [
    '# 9. Werkzeuge: alle Operationen für API und MCP',
    '',
    `Dieses Kapitel listet alle ${tools.length} Operationen, die ein KI-Assistent über den MCP-Server aufrufen kann. Jede ist ein Aufruf der API unter \`/api/v1\` mit denselben Rechten. Es wird mit \`npm run docs\` aus dem Code erzeugt. Nicht von Hand ändern.`,
    '',
    '- Ein Token sieht nur die Operationen, die seine Person darf. Ein Mitglieder-Token sieht nur das Mitgliederportal.',
    '- „Ändert“ heißt: Die Operation schreibt Daten. Ein Token mit „Nur lesen“ sieht sie nicht.',
    '- `body` ist der JSON-Body. Bei `PATCH` gehört `ifMatch` dazu, bei Geld-Aktionen `idempotencyKey` (Kapitel 7.5).',
    '- Eingaben und Antworten im Einzelnen stehen in der API-Referenz unter `/api/docs` Deiner Installation.',
    '',
  ];
  let n = 0;
  for (const [tag, list] of byTag) {
    out.push(`## 9.${++n} ${AREA[tag] ?? tag} (\`${tag}\`)`, '', '| Werkzeug | Aufruf | Was es tut | Ändert | Pflichtangaben |', '|---|---|---|---|---|');
    for (const t of list) {
      const writes = t.method !== 'GET' || !!routeAgentMeta.get(t.name)?.write;
      const what = t.description.replace(/\s*\([A-Z]+ [^)]*\)$/, '');
      out.push(`| \`${t.name}\` | \`${t.method} ${t.path}\` | ${cell(what)} | ${writes ? 'ja' : ''} | ${t.inputSchema.required.map((r) => `\`${r}\``).join(', ')} |`);
    }
    out.push('');
  }
  return out.join('\n');
}

function komplett(chapters: [string, string][]) {
  const head = '# OpenVerein-Anleitung (alle Kapitel)\n\nErzeugt aus den Kapiteln in docs/anleitung mit npm run docs. Nicht von Hand ändern.\n\n';
  return head + chapters.map(([, text]) => `${text}\n\n---\n\n`).join('');
}

/** One line per chapter, with the summary from the table in docs/anleitung/README.md (llmstxt.org format). */
function llms(readme: string, files: string[]) {
  const rows = [...readme.matchAll(/^\| \[(.+?)\]\((\d+-[^)]+\.md)\) \| (.+?) \|$/gm)];
  const linked = rows.map((r) => r[2]!);
  if (linked.length !== files.length || [...files].sort().join() !== [...linked].sort().join()) throw new Error('docs/anleitung/README.md: die Kapiteltabelle nennt nicht alle Kapitel.');
  return [
    '# OpenVerein',
    '',
    '> Vereinsverwaltung für den eingetragenen Verein in Deutschland: Mitglieder, Beiträge, Rechnungen, SEPA, Bank, Buchhaltung, Spenden und Mitgliederportal. Offen (AGPL-3.0), selbst gehostet, komplett exportierbar. Jede Aktion der App ist auch über die API und den MCP-Server möglich.',
    '',
    'Die Anleitung ist auf Deutsch und nennt die Beschriftungen genau so, wie sie in der App stehen. Steht dort „Das kann OpenVerein noch nicht.“, gibt es die Funktion nicht.',
    '',
    '## Anleitung',
    '',
    ...rows.map(([, title, file, summary]) => `- [${title}](${RAW}/${DIR}/${file}): ${summary}`),
    '',
    '## Für KI-Assistenten',
    '',
    `- [Alle Kapitel in einer Datei](${RAW}/${DIR}/openverein-komplett.md): die ganze Anleitung zum Anhängen an einen Chat`,
    `- [Skill für Claude Code](${RAW}/plugins/openverein/skills/openverein/SKILL.md): wie ein Agent mit OpenVerein arbeitet`,
    '- [API-Beschreibung der Demo](https://klub2.ki-klub-werder.de/api/v1/openapi.json): OpenAPI 3.1, jede Installation liefert sie unter `/api/v1/openapi.json`',
    '',
    '## Optional',
    '',
    `- [README](${RAW}/README.md): Funktionen, Demo, lokal starten`,
    `- [Betrieb](${RAW}/docs/operations.md): Installation, Updates, Sicherung`,
    `- [Für Mitwirkende](${RAW}/AGENTS.md): Regeln für Änderungen am Code`,
    '',
  ].join('\n');
}

const files = new Map<string, string>();
files.set(`${DIR}/09-werkzeuge.md`, await werkzeuge());
const chapters = chapterFiles().map(({ file }): [string, string] => [file, files.get(`${DIR}/${file}`) ?? readFileSync(`${DIR}/${file}`, 'utf8')]);
if (!chapters.some(([f]) => f === '09-werkzeuge.md')) chapters.push(['09-werkzeuge.md', files.get(`${DIR}/09-werkzeuge.md`)!]);
files.set(`${DIR}/openverein-komplett.md`, komplett(chapters));
files.set('llms.txt', llms(readFileSync(`${DIR}/README.md`, 'utf8'), chapters.map(([f]) => f)));

const read = (p: string) => { try { return readFileSync(p, 'utf8'); } catch { return null; } };
const stale = [...files].filter(([p, text]) => read(p) !== text).map(([p]) => p);
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error(`Veraltet: ${stale.join(', ')}. Führ npm run docs aus und committe das Ergebnis.`);
    process.exit(1);
  }
} else {
  for (const p of stale) writeFileSync(p, files.get(p)!);
  console.log(stale.length ? `Geschrieben: ${stale.join(', ')}` : 'Alles aktuell.');
}
