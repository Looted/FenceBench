import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { redactSecrets, redactText, redactValue, scopeSecrets } from '../src/arm-secrets.ts';
import { ARMS_DIR } from '../src/config.ts';
import { RULE_RECORD_PATHS } from '../src/grade.ts';
import { loadArmHost } from '../src/workspace.ts';

const KEY = 'ts-test-0123456789abcdef';
// The tests use their own stand-in: an operator's real key stays out of them and out of their output.
delete process.env.TYPESAFE_API_KEY;
const temp = () => mkdtempSync(join(tmpdir(), 'fb-jev-'));
const setup = (env: Record<string, string>, arm = 'kibi-jev') => {
  const dir = temp();
  const r = spawnSync(join(ARMS_DIR, arm, 'setup'), [dir, dir, join(dir, 'run')], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
  return { ...r, dir };
};

test('kibi-jev is the kibi arm plus the key', () => {
  const { secret_env, ...host } = loadArmHost('kibi-jev');
  assert.deepEqual(host, loadArmHost('kibi'));
  assert.deepEqual(secret_env, ['TYPESAFE_API_KEY']);
  assert.equal(String(RULE_RECORD_PATHS['kibi-jev']), String(RULE_RECORD_PATHS.kibi));
});

test('kibi-jev fails before installing anything without the key or the pack, and never prints the key', () => {
  const noKey = setup({});
  assert.equal(noKey.status, 1);
  assert.match(noKey.stderr, /needs TYPESAFE_API_KEY/);
  const noPacks = setup({ TYPESAFE_API_KEY: KEY, KIBI_SOURCE_PACKS: temp() });
  assert.equal(noPacks.status, 1);
  assert.match(noPacks.stderr, /expected one getkibi-plugin-jev/);
  const both = setup({ TYPESAFE_API_KEY: KEY, FENCEBENCH_KIBI_JEV: '1' }, 'kibi-models');
  assert.equal(both.status, 1);
  assert.match(both.stderr, /set one/);
  for (const r of [noKey, noPacks, both]) {
    assert.ok(!(r.stdout + r.stderr).includes(KEY));
    assert.deepEqual(readdirSync(r.dir), []);
  }
});

/** The setup's own install block, run with stand-in packs that carry the real package names. */
test('kibi-jev installs and activates the plugin without writing the key anywhere', () => {
  const root = temp();
  const packs = join(root, 'packs-in');
  const pack = (name: string, manifest: object) => {
    const src = join(root, 'src', name);
    mkdirSync(src, { recursive: true });
    mkdirSync(packs, { recursive: true });
    writeFileSync(join(src, 'package.json'), JSON.stringify({ name: `@getkibi/${name}`, type: 'module', main: 'i.js', ...manifest }));
    writeFileSync(join(src, 'i.js'), 'export default 1;\n');
    assert.equal(spawnSync('npm', ['pack', '--silent', '--pack-destination', packs], { cwd: src }).status, 0);
  };
  pack('plugin-jev', { version: '1.0.0' });
  pack('plugin-sdk', { version: '0.10.1' });
  const ws = join(root, 'ws');
  const run = join(root, 'run');
  mkdirSync(join(ws, 'node_modules', '.bin'), { recursive: true });
  mkdirSync(run);
  writeFileSync(join(ws, 'package.json'), JSON.stringify({ name: 'x', private: true, kibi: { plugins: [{ package: '@getkibi/plugin-jev', capabilities: { 'kibi.semantic-classifier.v1': { mode: 'replace' } } }] } }));
  const script = readFileSync(join(ARMS_DIR, 'kibi', 'setup'), 'utf8');
  const check = script.slice(script.indexOf("# Kibi's optional model plugins"), script.indexOf('# Project-local Kibi'));
  const install = script.slice(script.indexOf('# The model plugin, installed'));
  writeFileSync(join(root, 'block.sh'), `set -euo pipefail\nrun="$1"\n${check}${install}`);
  const r = spawnSync('bash', [join(root, 'block.sh'), run], { cwd: ws, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: root, FENCEBENCH_KIBI_JEV: '1', KIBI_SOURCE_PACKS: packs, TYPESAFE_API_KEY: KEY } });
  assert.equal(r.status, 0, r.stderr);
  const pkg = JSON.parse(readFileSync(join(ws, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.kibi.plugins, [{ package: '@getkibi/plugin-jev', capabilities: { 'kibi.semantic-classifier.v1': { mode: 'augment' }, 'kibi.vocabulary-alignment.v1': { mode: 'augment' } } }]);
  assert.match(readFileSync(join(run, 'jev.txt'), 'utf8'), /TYPESAFE_API_KEY present: yes/);
  const written = [r.stdout, r.stderr, readFileSync(join(ws, 'package.json'), 'utf8'), readFileSync(join(run, 'jev.txt'), 'utf8'), readFileSync(join(run, 'jev-install.log'), 'utf8')];
  assert.ok(written.every((t) => !t.includes(KEY)));
});

test('the key reaches only the arm that names it, and is masked in its files', () => {
  const jev = loadArmHost('kibi-jev');
  const env: NodeJS.ProcessEnv = { TYPESAFE_API_KEY: KEY, OTHER: 'x' };
  assert.deepEqual(scopeSecrets(env, loadArmHost('kibi')), { OTHER: 'x' });
  assert.equal(scopeSecrets(env, jev).TYPESAFE_API_KEY, KEY);

  const dir = temp();
  mkdirSync(join(dir, 'sub'));
  const bytes = Buffer.concat([Buffer.from([0, 255]), Buffer.from(KEY), Buffer.from([0])]);
  writeFileSync(join(dir, 'sub', 'session.db'), bytes);
  writeFileSync(join(dir, 'transcript.jsonl'), `TYPESAFE_API_KEY=${KEY}\n${KEY}\n`);
  redactSecrets([dir, join(dir, 'missing')]);
  assert.equal(readFileSync(join(dir, 'transcript.jsonl'), 'utf8'), `TYPESAFE_API_KEY=${'*'.repeat(KEY.length)}\n${'*'.repeat(KEY.length)}\n`);
  const after = readFileSync(join(dir, 'sub', 'session.db'));
  assert.equal(after.length, bytes.length);
  assert.ok(!after.includes(KEY));
  assert.ok(!redactText(`a ${KEY}`).includes(KEY));
  assert.deepEqual(redactValue({ final_answer: KEY }), { final_answer: '*'.repeat(KEY.length) });
});
