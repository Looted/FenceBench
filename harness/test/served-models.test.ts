import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { renderArcsMarkdown, servedModelLines } from '../src/report-arcs.ts';
import { lookupServedModels, observedResponses, resolveServedModel } from '../src/served-models.ts';
import type { ArcRunRecord, ServedModels } from '../src/types.ts';

async function withEndpoint<T>(handle: (req: IncomingMessage, res: ServerResponse) => void, use: (base: string) => Promise<T>): Promise<T> {
  const server = createServer(handle);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { return await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`); }
  finally { server.closeAllConnections(); server.close(); }
}
const json = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
const KEY = 'sk-test-secret-123';

test('an alias is resolved from /model/info, without the key or credentials in the address', async () => {
  const seen: string[] = [];
  const m = await withEndpoint((req, res) => {
    seen.push(`${req.url} ${req.headers.authorization}`);
    json(res, 200, { data: [
      { model_name: 'other', litellm_params: { model: 'x/y' } },
      { model_name: 'coder', litellm_params: { model: 'openai/mistral-5-nano', api_base: 'http://user:pw@gpu:8000/v1?key=1', api_key: KEY }, model_info: { id: 'dep-1' } },
    ] });
  }, (base) => resolveServedModel('coder', { base, key: KEY }));
  assert.deepEqual(seen, [`/v1/model/info Bearer ${KEY}`]);
  assert.deepEqual({ ...m, checked_at: undefined }, { alias: 'coder', resolved: 'openai/mistral-5-nano', source: 'model_info', model_id: 'dep-1', api_base: 'http://gpu:8000/v1', checked_at: undefined });
  assert.ok(!JSON.stringify(m).includes(KEY));
});

test('when /model/info fails the /models listing is used', async () => {
  const m = await withEndpoint((req, res) => req.url === '/v1/models' ? json(res, 200, { data: [{ id: 'coder', root: 'Qwen/Qwen3-Coder' }] }) : json(res, 404, {}),
    (base) => resolveServedModel('coder', { base }));
  assert.deepEqual([m.resolved, m.source, m.error], ['Qwen/Qwen3-Coder', 'models', '/model/info: HTTP 404']);
});

test('a lookup that fails records unknown with the error and does not throw', async () => {
  const listed = await withEndpoint((req, res) => req.url === '/v1/models' ? json(res, 200, { data: [{ id: 'coder' }] }) : json(res, 401, { error: `Received API Key = ${KEY}` }),
    (base) => resolveServedModel('coder', { base, key: KEY }));
  assert.deepEqual([listed.resolved, listed.error], ['unknown', '/model/info: HTTP 401; /models: names only the alias']);
  const silent = await withEndpoint(() => {}, (base) => resolveServedModel('coder', { base }, 200));
  assert.equal(silent.resolved, 'unknown');
  assert.match(silent.error!, /\/model\/info: .*timeout.*\/models: /i);
  const none = await resolveServedModel('coder', undefined);
  assert.deepEqual([none.resolved, none.source], ['unknown', 'none']);
});

test('the agent alias and endpoint are those OpenCode is configured with', async () => {
  const before = { ...process.env };
  try {
    await withEndpoint((req, res) => json(res, 200, { data: [{ model_name: 'coder', litellm_params: { model: 'openai/m' } }] }), async (base) => {
      process.env.FENCEBENCH_OPENCODE_BASE_URL = base;
      const served = await lookupServedModels({ agent: { host: 'opencode', model: 'km-ai-192/coder', max_turns: 1, timeout_minutes: 1 } });
      assert.deepEqual([served.agent?.alias, served.agent?.resolved, served.judge, served.user], ['coder', 'openai/m', undefined, undefined]);
    });
  } finally { process.env = before; }
});

test('a judge call logs the response model and the LiteLLM headers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-served-'));
  try {
    await withEndpoint((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json', 'x-litellm-model-id': 'dep-1', 'x-litellm-model-api-base': 'http://gpu:8000/v1', 'x-litellm-response-cost': '0.5' });
      res.end(JSON.stringify({ model: 'mistral-5-nano', choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }] }));
    }, async (base) => {
      // The call blocks, so it runs in a child while this process serves the endpoint.
      const script = join(dir, 'call.mjs');
      writeFileSync(join(dir, 'prompt.md'), 'PROMPT');
      const opts = { promptFile: join(dir, 'prompt.md'), schema: {}, model: 'coder', cwd: dir, timeoutMs: 20_000, role: 'judge' };
      writeFileSync(script, `import { runStructuredCliOnce } from ${JSON.stringify(join(import.meta.dirname, '..', 'src', 'structured-cli.ts'))}; runStructuredCliOnce(${JSON.stringify(opts)});`);
      await once(spawn(process.execPath, [script], { env: { ...process.env, FENCEBENCH_JUDGE_CLI: 'openai', FENCEBENCH_JUDGE_BASE_URL: base } }), 'close');
    });
    assert.deepEqual(observedResponses(dir), { judge: { models: ['mistral-5-nano'], model_ids: ['dep-1'], api_bases: ['http://gpu:8000/v1'], responses: 1, response_cost_usd: 0.5 } });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const run = (resolved?: string, observed: ServedModels['observed'] = {}): ArcRunRecord => ({
  id: 'x', spec: { project: 'p', arc: 'a', family: 'recall', arm: 'kibi', attempt: 1, agent: { host: 'opencode', model: 'km-ai-192/coder', max_turns: 1, timeout_minutes: 1 } }, started_at: '', steps: [],
  ...(resolved ? { served_models: { judge: { alias: 'coder', resolved, source: 'model_info', checked_at: '' }, observed } } : {}),
});

test('the report names the served models and warns when runs differ', () => {
  assert.deepEqual(servedModelLines([run('openai/a'), run('openai/a'), run()]), ['Served models: judge: coder → openai/a (2 runs); not recorded in 1 of 3 runs.']);
  const md = renderArcsMarkdown('p', [run('openai/a'), run('openai/b')]);
  assert.match(md, /Served models: judge: coder → openai\/a \(1 run\), coder → openai\/b \(1 run\)\./);
  assert.match(md, /\*\*Warning: runs in this report were served by different models \(judge: /);
  const seen = (model: string) => run('unknown', { judge: { models: [model], model_ids: [], api_bases: [], responses: 1 } });
  assert.match(servedModelLines([seen('a'), seen('b')]).join('\n'), /Warning/);
  assert.doesNotMatch(servedModelLines([seen('coder'), seen('coder')]).join('\n'), /Warning/);
});
