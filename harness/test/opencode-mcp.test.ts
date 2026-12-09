import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { opencodeMcpConfig } from '../src/opencode.ts';

test('every local MCP server gets the legacy protocol; remote servers are left alone', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'oc-mcp-')), 'mcp.json');
  writeFileSync(file, JSON.stringify({ mcpServers: { 'basic-memory': { command: 'uvx', args: ['basic-memory', 'mcp'], env: { A: '1' } }, tracker: { command: 'node', args: ['t.js'] }, remote: { url: 'http://x/mcp' } } }));
  const mcp = opencodeMcpConfig(file);
  assert.equal(mcp['basic-memory'].protocol, 'legacy');
  assert.equal(mcp.tracker.protocol, 'legacy');
  assert.deepEqual(mcp['basic-memory'].command, ['uvx', 'basic-memory', 'mcp']);
  assert.equal(mcp.remote.type, 'remote');
  assert.equal('protocol' in mcp.remote, false);
});
