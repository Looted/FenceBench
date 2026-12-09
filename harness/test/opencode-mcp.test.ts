import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { opencodeMcpConfig } from '../src/opencode.ts';

test('a local MCP server gets the protocol its config pins, others none; remote servers are left alone', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'oc-mcp-')), 'mcp.json');
  writeFileSync(file, JSON.stringify({ mcpServers: { 'basic-memory': { command: 'uvx', args: ['basic-memory', 'mcp'], opencode_protocol: '2026-07-28', env: { A: '1' } }, tracker: { command: 'node', args: ['t.js'] }, remote: { url: 'http://x/mcp' } } }));
  const mcp = opencodeMcpConfig(file);
  assert.equal(mcp['basic-memory'].protocol, '2026-07-28');
  assert.equal('protocol' in mcp.tracker, false);
  assert.deepEqual(mcp['basic-memory'].command, ['uvx', 'basic-memory', 'mcp']);
  assert.equal(mcp.remote.type, 'remote');
  assert.equal('protocol' in mcp.remote, false);
});
