import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// ovctl backup against a stub `docker` on PATH (no containers): paths with spaces, a failing dump, what counts as a backup.
// The live round trip with real containers is scripts/ovctl-roundtrip.sh.
const STUB = `#!/usr/bin/env bash
case "$*" in
  *pg_dump*) if [ -n "\${FAIL_DUMP:-}" ]; then echo halb; exit 1; fi; echo dump ;;
  *"select distinct sha256"*) if [ -n "\${MISSING:-}" ]; then echo "$MISSING"; fi ;;
  *"select distinct f.sha256"*) echo "$MISSING  satzung.txt  TSV A" ;;
  *"restoreClub-cli.ts"*) echo "restored $*" ;;
  *tar*-czf*) d="$(mktemp -d)"; tar -czf - -C "$d" .; rm -rf "$d" ;;
esac
exit 0
`;

let root: string;
let backups: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ovctl test '));
  backups = join(root, 'meine backups');
  mkdirSync(join(root, 'deploy'));
  mkdirSync(join(root, 'bin'));
  copyFileSync('ovctl', join(root, 'ovctl'));
  writeFileSync(join(root, 'deploy/.env'), 'DATA_KEY=x\nDOMAIN=localhost\n');
  writeFileSync(join(root, 'bin/docker'), STUB);
  chmodSync(join(root, 'bin/docker'), 0o755);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function ovctl(cmd: string, env: Record<string, string> = {}, ...args: string[]) {
  return spawnSync('bash', [join(root, 'ovctl'), cmd, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`, BACKUP_DIR: backups, BACKUP_KEEP: '1', ...env },
  });
}

describe('ovctl backup', () => {
  it('keeps only the newest finished backups in a folder whose path has a space', () => {
    mkdirSync(join(backups, 'openverein-20200101-000000'), { recursive: true });
    mkdirSync(join(backups, 'openverein-20200102-000000'));
    const r = ovctl('backup');
    expect(r.status, r.stderr).toBe(0);
    const [left, ...rest] = readdirSync(backups);
    expect(rest).toEqual([]);
    expect(left).toMatch(/^openverein-\d{8}-\d{6}$/);
    expect(existsSync(join(backups, left ?? '', 'SHA256SUMS'))).toBe(true);
  });

  it('leaves no backup behind when the dump fails, and never prunes a finished one for it', () => {
    mkdirSync(join(backups, 'openverein-20200101-000000'), { recursive: true });
    const r = ovctl('backup', { FAIL_DUMP: '1' });
    expect(r.status).not.toBe(0);
    expect(readdirSync(backups)).toEqual(['openverein-20200101-000000']);
  });

  it('goes on with an incomplete safety backup before a restore, but says so and stays strict otherwise', () => {
    expect(ovctl('backup').status).toBe(0);
    const [target] = readdirSync(backups) as [string];
    const MISSING = 'a'.repeat(64);

    const strict = ovctl('backup', { MISSING });
    expect(strict.status).not.toBe(0);
    expect(strict.stderr).toContain('Sicherung unvollständig: 1 Dateien fehlen');

    const r = ovctl('restore-club', { MISSING, OVCTL_YES: '1' }, join(backups, target), 'a.example.org');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain(`${MISSING}  satzung.txt  TSV A`);
    expect(r.stdout).toContain('Unvollständig gesichert');
    expect(r.stdout).not.toContain('Gesichert: ');
    expect(r.stdout).toMatch(/restored .*restoreClub-cli\.ts a\.example\.org openverein_restore_club openverein-/);
    const [incomplete, ...more] = readdirSync(backups).filter((d) => d !== target);
    expect(more).toEqual([]);
    expect(incomplete).toMatch(/\.unvollstaendig$/);
    // The way back: it can be restored itself and survives its own safety backup.
    const older = 'openverein-20200101-000000.unvollstaendig';
    renameSync(join(backups, incomplete!), join(backups, older));
    expect(ovctl('restore-club', { MISSING, OVCTL_YES: '1' }, join(backups, older), 'a.example.org').status).toBe(0);
    expect(readdirSync(backups)).toContain(older);
  });

  it('doctor does not count an unfinished backup as the last one', () => {
    mkdirSync(join(backups, 'openverein-20200101-000000'), { recursive: true });
    mkdirSync(join(backups, 'openverein-20991231-000000.partial'));
    const r = ovctl('doctor');
    expect(r.stdout).toMatch(/Letzte Sicherung.*: openverein-20200101-000000\n/);
  });
});
