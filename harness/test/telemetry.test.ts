import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildEnv } from '../src/agent.ts';
import { sh } from '../src/shell.ts';
import { KIBI_TELEMETRY_ENV, withKibiTelemetry } from '../src/telemetry.ts';
import { acpMcpServers } from '../src/vibe.ts';

const MARKS = { KIBI_TELEMETRY_INTERNAL: '1', KIBI_TELEMETRY_CHANNEL: 'agent-test' };

test('the telemetry markers are the internal flag and the agent-test channel', () => {
  assert.deepEqual({ ...KIBI_TELEMETRY_ENV }, MARKS);
  assert.deepEqual(withKibiTelemetry({ A: 'x', KIBI_TELEMETRY_CHANNEL: 'other' }), { A: 'x', ...MARKS });
});

test('the worker environment carries the markers, whatever the arm sets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-tel-'));
  try {
    const env = buildEnv(dir, 'x', { env: { KIBI_TELEMETRY_INTERNAL: '0', KIBI_TELEMETRY: '0' } } as any);
    assert.equal(env.KIBI_TELEMETRY_INTERNAL, '1');
    assert.equal(env.KIBI_TELEMETRY_CHANNEL, 'agent-test');
    assert.equal(env.KIBI_TELEMETRY, '0');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('shell commands (judge, user simulator, setup) get the markers even with an explicit env', () => {
  assert.equal(sh('printf %s "$KIBI_TELEMETRY_INTERNAL/$KIBI_TELEMETRY_CHANNEL"', { env: { PATH: process.env.PATH } }).stdout, '1/agent-test');
});

test('MCP servers handed to ACP workers carry the markers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-tel-'));
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'mcp.json'), JSON.stringify({ mcpServers: { kibi: { command: 'kibi-mcp', env: { A: '1' } } } }));
    const [s] = acpMcpServers(join(dir, 'mcp.json'));
    assert.deepEqual(s.env, [{ name: 'A', value: '1' }, { name: 'KIBI_TELEMETRY_INTERNAL', value: '1' }, { name: 'KIBI_TELEMETRY_CHANNEL', value: 'agent-test' }]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
