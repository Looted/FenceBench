import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const MODULE = join(import.meta.dirname, '..', 'src', 'structured-cli.ts');
const SCHEMA = { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' } } };

/** One structured call in a child process (it blocks, so the fake endpoint must live in another process). */
async function call(status: number, content: string): Promise<{ result: any; request: any; auth?: string }> {
  let request: any; let auth: string | undefined;
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    request = { url: req.url, ...JSON.parse(body) }; auth = req.headers.authorization;
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(status === 200 ? { model: 'm', choices: [{ finish_reason: 'stop', message: { content } }] } : { error: { message: content } }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const dir = mkdtempSync(join(tmpdir(), 'fb-structured-'));
  try {
    const opts = { promptFile: join(dir, 'prompt.md'), schema: SCHEMA, model: 'm', cwd: dir, timeoutMs: 20_000 };
    writeFileSync(opts.promptFile, 'PROMPT');
    const script = join(dir, 'call.mjs');
    writeFileSync(script, `import { runStructuredCliOnce } from ${JSON.stringify(MODULE)}; console.log(JSON.stringify(runStructuredCliOnce(${JSON.stringify(opts)})));`);
    const child = spawn(process.execPath, [script], { env: { ...process.env, FENCEBENCH_JUDGE_CLI: 'openai', FENCEBENCH_JUDGE_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, FENCEBENCH_JUDGE_API_KEY_ENV: 'FB_TEST_KEY', FB_TEST_KEY: 'k' } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    await once(child, 'close');
    return { result: JSON.parse(out), request, auth };
  } finally { server.close(); rmSync(dir, { recursive: true, force: true }); }
}

test('the openai judge sends the prompt with its schema and reads the JSON answer', async () => {
  const { result, request, auth } = await call(200, '```json\n{"ok": true}\n```');
  assert.deepEqual(result.structured, { ok: true });
  assert.equal(result.cli, 'openai');
  assert.equal(request.url, '/v1/chat/completions');
  assert.equal(request.model, 'm');
  assert.equal(auth, 'Bearer k');
  assert.match(request.messages[1].content, /^PROMPT\n/);
  assert.ok(request.messages[1].content.includes(JSON.stringify(SCHEMA)));
});

test('the openai judge reports an endpoint error or a reply without JSON', async () => {
  assert.match((await call(500, 'down')).result.error, /^openai error: HTTP 500/);
  assert.match((await call(200, 'no json here')).result.error, /^no structured output/);
});
