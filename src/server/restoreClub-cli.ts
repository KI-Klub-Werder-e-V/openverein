// Puts one club back from a backup; called by `./ovctl restore-club`, which loads the dump into the scratch database
// and drops it afterwards: node src/server/restoreClub-cli.ts <hostname> <scratch database> <backup name> < files.tar.gz
import { config } from './config.ts';
import { assertDataKey } from './crypto.ts';
import { createDb } from './db.ts';
import { Problem } from './http/problem.ts';
import { restoreClub } from './restoreClub.ts';

const [hostname, scratch, backup] = process.argv.slice(2);
if (!hostname || !scratch || !backup) {
  console.error('Aufruf: restoreClub-cli.ts <hostname> <hilfsdatenbank> <sicherung> < files.tar.gz');
  process.exit(2);
}
assertDataKey();
const source = new URL(config.databaseUrl);
source.pathname = `/${scratch}`;
const db = createDb(config.databaseUrl);
try {
  const r = await restoreClub(db, source.toString(), hostname.toLowerCase(), process.stdin, backup);
  console.log(`${r.name}: ${Object.values(r.restored).reduce((a, b) => a + b, 0)} Zeilen zurückgespielt, ${r.erased} gelöschte Personen erneut anonymisiert.`);
} catch (err) {
  console.error(err instanceof Problem ? [err.message, err.detail].filter(Boolean).join(' ') : err);
  process.exitCode = 1;
} finally {
  await db.destroy();
  process.stdin.destroy();
}
