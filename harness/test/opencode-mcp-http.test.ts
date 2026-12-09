import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runOpencodeAgent } from '../src/opencode.ts';
import type { AgentConfig, ArmHost } from '../src/types.ts';

/** A fake `opencode acp` that keeps a copy of the opencode.json it was launched with and logs a connect line. */
const FAKE_OPENCODE = `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const dir = process.env.FAKE_DIR;
const n = fs.readdirSync(dir).filter((f) => f.startsWith('config-')).length + 1;
fs.copyFileSync(process.env.OPENCODE_CONFIG, dir + '/config-' + n + '.json');
const send = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l);
  if (m.method === 'initialize') send(m.id, { protocolVersion: 1 });
  else if (m.method === 'session/new' || m.method === 'session/load') {
    send(m.id, { sessionId: 's1', configOptions: [] });
    setTimeout(() => process.stderr.write('INFO message="mcp connected" server=basic-memory tools=3\\n'), 100);
  } else if (m.method === 'session/prompt') send(m.id, { stopReason: 'end_turn', usage: { inputTokens: 1, outputTokens: 1 } });
});
`;

/** A fake MCP server: with --port it listens there after SERVER_DELAY_MS (never, with SERVER_NEVER); it records its pid and arguments. */
const FAKE_SERVER = `
const fs = require('node:fs');
const http = require('node:http');
const dir = process.env.FAKE_DIR;
const args = process.argv.slice(2);
fs.appendFileSync(dir + '/server-starts', JSON.stringify({ pid: process.pid, args, cwd: process.cwd(), marker: process.env.SERVER_MARKER, session: process.env.SESSION_MARKER }) + '\\n');
const port = Number(args[args.indexOf('--port') + 1]);
console.log('fake server starting');
if (process.env.SERVER_NEVER) setInterval(() => {}, 1000);
else setTimeout(() => http.createServer((q, r) => { r.statusCode = 406; r.end('nope'); }).listen(port, '127.0.0.1'), Number(process.env.SERVER_DELAY_MS ?? 0));
`;

const agent: AgentConfig = { host: 'opencode', model: 'anthropic/test', max_turns: 5, timeout_minutes: 1 };

function setup(entry: Record<string, any>) {
  const root = mkdtempSync(join(tmpdir(), 'fb-ochttp-'));
  const run = join(root, 'run'); const ws = join(root, 'ws'); const fake = join(root, 'fake');
  for (const d of [run, ws, fake]) mkdirSync(d);
  const bin = join(root, 'opencode');
  writeFileSync(bin, FAKE_OPENCODE); chmodSync(bin, 0o755);
  const script = join(root, 'server.js');
  writeFileSync(script, FAKE_SERVER);
  const mcp = join(root, 'mcp.json');
  writeFileSync(mcp, JSON.stringify({ mcpServers: { 'basic-memory': { command: process.execPath, args: [script, 'mcp'], env: { SERVER_MARKER: 'm1' }, ...entry } } }));
  const host: ArmHost = { opencode_mcp_config: mcp };
  const saved = { ...process.env };
  Object.assign(process.env, { FENCEBENCH_OPENCODE_BIN: bin, FAKE_DIR: fake, SESSION_MARKER: 's' });
  const cleanup = () => { process.env = saved; rmSync(root, { recursive: true, force: true }); };
  const starts = () => (existsSync(join(fake, 'server-starts')) ? readFileSync(join(fake, 'server-starts'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  const config = (n = 1) => JSON.parse(readFileSync(join(fake, `config-${n}.json`), 'utf8')).mcp['basic-memory'];
  return { run, ws, fake, host, cleanup, starts, config };
}
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const HTTP = { opencode_protocol: '2026-07-28', opencode_http: { args: ['--transport', 'streamable-http', '--port', '{port}'], path: '/mcp', ready_seconds: 30 } };

test('an opencode_http server is pre-started, wired as a remote entry, killed after the session, and not counted in wall_seconds', async () => {
  const t = setup(HTTP);
  process.env.SERVER_DELAY_MS = '2500';
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    const [s] = t.starts();
    assert.equal(t.starts().length, 1);
    const port = Number(s.args[s.args.indexOf('--port') + 1]);
    assert.ok(port > 0);
    assert.deepEqual(s.args.slice(0, 3), ['mcp', '--transport', 'streamable-http']);
    assert.equal(s.marker, 'm1');
    assert.equal(s.session, 's');
    assert.ok(s.cwd.endsWith('ws'));
    assert.deepEqual(t.config(), { type: 'remote', url: `http://127.0.0.1:${port}/mcp`, protocol: '2026-07-28', enabled: true });
    assert.equal(alive(s.pid), false);
    assert.match(readFileSync(join(t.run, 'mcp-basic-memory-http.log'), 'utf8'), /fake server starting/);
    assert.ok(r.opencode_mcp_http_start_seconds >= 2, String(r.opencode_mcp_http_start_seconds));
    assert.ok(r.usage.wall_seconds <= 1, String(r.usage.wall_seconds));
    assert.equal(r.terminal_reason, 'end_turn');
    assert.ok(r.tools_available.includes('mcp__basic-memory__connected'));
  } finally { t.cleanup(); }
});

test('a resume starts a fresh server and rewrites the remote entry with its new port', async () => {
  const t = setup(HTTP);
  try {
    await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'more', t.host, t.ws, t.run, { session: 's1', round: 1 });
    const starts = t.starts();
    assert.equal(starts.length, 2);
    const port = (i: number) => Number(starts[i].args[starts[i].args.indexOf('--port') + 1]);
    assert.equal(t.config(2).url, `http://127.0.0.1:${port(1)}/mcp`);
    assert.equal(t.config(2).type, 'remote');
    assert.equal(alive(starts[1].pid), false);
    assert.ok(existsSync(join(t.run, 'mcp-basic-memory-http-reply1.log')));
    assert.equal(typeof r.opencode_mcp_http_start_seconds, 'number');
  } finally { t.cleanup(); }
});

test('a server that is not up within ready_seconds is killed and the local entry is used, with a note', async () => {
  const t = setup({ ...HTTP, opencode_http: { ...HTTP.opencode_http, ready_seconds: 1 } });
  process.env.SERVER_NEVER = '1';
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    const [s] = t.starts();
    assert.equal(t.starts().length, 1);
    assert.equal(alive(s.pid), false);
    const c = t.config();
    assert.equal(c.type, 'local');
    assert.equal(c.command.length, 3);
    assert.equal(c.command[2], 'mcp');
    assert.equal(c.protocol, '2026-07-28');
    assert.deepEqual(c.environment, { SERVER_MARKER: 'm1' });
    assert.match(readFileSync(join(t.run, 'agent-stderr.log'), 'utf8'), /\[fencebench\] MCP server basic-memory not up over HTTP at http:\/\/127\.0\.0\.1:\d+\/mcp within 1s/);
    assert.equal(r.terminal_reason, 'end_turn');
  } finally { t.cleanup(); }
});

test('an entry without opencode_http is unchanged: a local entry, no server started', async () => {
  const t = setup({ opencode_protocol: '2026-07-28' });
  try {
    const r: any = await runOpencodeAgent(t.run, 'a', agent, 'do it', t.host, t.ws, t.run);
    assert.equal(t.starts().length, 0);
    const c = t.config();
    assert.equal(c.type, 'local');
    assert.equal(c.protocol, '2026-07-28');
    assert.equal('opencode_mcp_http_start_seconds' in r, false);
    assert.equal(existsSync(join(t.run, 'mcp-basic-memory-http.log')), false);
  } finally { t.cleanup(); }
});
