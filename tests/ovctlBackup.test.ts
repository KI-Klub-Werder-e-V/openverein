import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// ovctl backup against a stub `docker` on PATH (no containers): paths with spaces, a failing dump, what counts as a backup.
// The live round trip with real containers is scripts/ovctl-roundtrip.sh.
const STUB = `#!/usr/bin/env bash
case "$*" in
  *pg_dump*) if [ -n "\${FAIL_DUMP:-}" ]; then echo halb; exit 1; fi; echo dump ;;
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

function ovctl(cmd: string, env: Record<string, string> = {}) {
  return spawnSync('bash', [join(root, 'ovctl'), cmd], {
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

  it('doctor does not count an unfinished backup as the last one', () => {
    mkdirSync(join(backups, 'openverein-20200101-000000'), { recursive: true });
    mkdirSync(join(backups, 'openverein-20991231-000000.partial'));
    const r = ovctl('doctor');
    expect(r.stdout).toMatch(/Letzte Sicherung.*: openverein-20200101-000000\n/);
  });
});
