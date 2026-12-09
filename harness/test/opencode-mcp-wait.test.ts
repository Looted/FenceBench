import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runOpencodeAgent } from '../src/opencode.ts';
import type { AgentConfig, ArmHost } from '../src/types.ts';

/** A fake `opencode acp`: launch N logs what FAKE_MCP_PLAN[N-1] says right after session/new answers, and records each launch and each prompt. */
const FAKE = `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const dir = process.env.FAKE_DIR;
const plan = JSON.parse(process.env.FAKE_MCP_PLAN);
const launch = fs.readdirSync(dir).filter((f) => f.startsWith('launch-')).length + 1;
fs.writeFileSync(dir + '/launch-' + launch, '');
const line = plan[Math.min(launch, plan.length) - 1];
const send = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l);
  if (m.method === 'initialize') send(m.id, { protocolVersion: 1 });
  else if (m.method === 'session/new' || m.method === 'session/load') {
    send(m.id, { sessionId: 's1', configOptions: [] });
    if (line) setTimeout(() => process.stderr.write(line + '\\n'), 100);
  } else if (m.method === 'session/prompt') {
    fs.appendFileSync(dir + '/prompts', 'launch-' + launch + '\\n');
    send(m.id, { stopReason: 'end_turn', usage: { inputTokens: 1, outputTokens: 1 } });
  }
});
`;
const FAILED = 'WARN message="mcp connect failed" server=basic-memory status.status=failed status.error="connection is serving the 2026-07-28 protocol"';
const OK = 'INFO message="mcp connected" server=basic-memory tools=3';

const agent: AgentConfig = { host: 'opencode', model: 'anthropic/test', max_turns: 5, timeout_minutes: 1 };

function setup(plan: Array<string | null>) {
  const root = mkdtempSync(join(tmpdir(), 'fb-ocwait-'));
  const run = join(root, 'run'); const ws = join(root, 'ws'); const fake = join(root, 'fake');
  for (const d of [run, ws, fake]) mkdirSync(d);
  const bin = join(root, 'opencode');
  writeFileSync(bin, FAKE); chmodSync(bin, 0o755);
  const mcp = join(root, 'mcp.json');
  writeFileSync(mcp, JSON.stringify({ mcpServers: { 'basic-memory': { command: 'uvx', args: ['basic-memory', 'mcp'] } } }));
  const host: ArmHost = { opencode_mcp_config: mcp };
  const saved = { ...process.env };
  Object.assign(process.env, { FENCEBENCH_OPENCODE_BIN: bin, FAKE_DIR: fake, FAKE_MCP_PLAN: JSON.stringify(plan) });
  const cleanup = () => { process.env = saved; rmSync(root, { recursive: true, force: true }); };
  return { run, ws, fake, host, cleanup };
}

test('a failed MCP connect restarts the session before the prompt, which is sent once', async () => {
  const t = setup([FAILED, OK]);
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    assert.equal(readdirSync(t.fake).filter((f) => f.startsWith('launch-')).length, 2);
    assert.equal(readFileSync(join(t.fake, 'prompts'), 'utf8'), 'launch-2\n');
    assert.equal(r.opencode_mcp_connect_retries, 1);
    assert.equal('opencode_mcp_connect_failed' in r, false);
    assert.equal(r.terminal_reason, 'end_turn');
    assert.ok(r.tools_available.includes('mcp__basic-memory__connected'));
    assert.ok(existsSync(join(t.run, 'agent-stderr.log.mcpfail1')));
    assert.ok(existsSync(join(t.run, 'transcript.jsonl.mcpfail1')));
    assert.ok(existsSync(join(t.run, 'acp.jsonl.mcpfail1')));
    assert.match(readFileSync(join(t.run, 'agent-stderr.log.mcpfail1'), 'utf8'), /restarting before the prompt/);
  } finally { t.cleanup(); }
});

test('connecting on the first try changes nothing', async () => {
  const t = setup([OK]);
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    assert.equal(readdirSync(t.fake).filter((f) => f.startsWith('launch-')).length, 1);
    assert.equal(readFileSync(join(t.fake, 'prompts'), 'utf8'), 'launch-1\n');
    assert.equal('opencode_mcp_connect_retries' in r, false);
    assert.equal('opencode_mcp_connect_failed' in r, false);
    assert.equal('opencode_stall_retries' in r, false);
    assert.equal(readdirSync(t.run).some((f) => f.includes('.mcpfail')), false);
  } finally { t.cleanup(); }
});

test('a server that never connects is retried three times, then the prompt is sent and the failure recorded', async () => {
  const t = setup([FAILED]);
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    assert.equal(readdirSync(t.fake).filter((f) => f.startsWith('launch-')).length, 4);
    assert.equal(readFileSync(join(t.fake, 'prompts'), 'utf8'), 'launch-4\n');
    assert.equal(r.opencode_mcp_connect_retries, 3);
    assert.deepEqual(r.opencode_mcp_connect_failed, ['basic-memory']);
    assert.ok(existsSync(join(t.run, 'agent-stderr.log.mcpfail3')));
  } finally { t.cleanup(); }
});

test('no connect line within the wait carries on with a note in the stderr log', async () => {
  const t = setup([null]);
  process.env.FENCEBENCH_OPENCODE_MCP_WAIT_SECONDS = '1';
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    assert.equal(readFileSync(join(t.fake, 'prompts'), 'utf8'), 'launch-1\n');
    assert.equal('opencode_mcp_connect_retries' in r, false);
    assert.match(readFileSync(join(t.run, 'agent-stderr.log'), 'utf8'), /\[fencebench\] no MCP connect result for basic-memory after 1s/);
  } finally { t.cleanup(); }
});
