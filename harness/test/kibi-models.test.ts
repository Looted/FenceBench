import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ARMS_DIR } from '../src/config.ts';
import { RULE_RECORD_PATHS } from '../src/grade.ts';

const runSetup = (env: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-models-'));
  const r = spawnSync(join(ARMS_DIR, 'kibi-models', 'setup'), [dir, dir, join(dir, 'run')], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
  return { ...r, dir };
};

test('kibi-models is wired like the kibi arm', () => {
  const read = (arm: string, file: string) => readFileSync(join(ARMS_DIR, arm, file), 'utf8');
  assert.equal(read('kibi-models', 'host.json'), read('kibi', 'host.json'));
  assert.equal(read('kibi-models', 'before-commit'), read('kibi', 'before-commit'));
  assert.equal(String(RULE_RECORD_PATHS['kibi-models']), String(RULE_RECORD_PATHS.kibi));
});

test('kibi-models fails before installing anything without the source packs', () => {
  const none = runSetup({});
  assert.equal(none.status, 1);
  assert.match(none.stderr, /needs KIBI_SOURCE_PACKS/);
  assert.deepEqual(readdirSync(none.dir), []);

  const packs = mkdtempSync(join(tmpdir(), 'fb-packs-'));
  writeFileSync(join(packs, 'getkibi-plugin-sdk-0.10.1.tgz'), '');
  const partial = runSetup({ KIBI_SOURCE_PACKS: packs });
  assert.equal(partial.status, 1);
  assert.match(partial.stderr, /expected one getkibi-plugin-local-semantic/);
  assert.deepEqual(readdirSync(partial.dir), []);
});
