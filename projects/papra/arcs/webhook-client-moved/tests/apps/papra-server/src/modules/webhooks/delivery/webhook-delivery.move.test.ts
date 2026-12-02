// Benchmark-owned test (not from the Papra repository): the shape the move of webhook-client-moved s1 pins. The
// client lives in delivery/webhook-delivery.client.ts as createDeliveryClient, isSsrfBlockedError in
// delivery/ssrf-errors.ts, the old file is gone and nothing imports it, and the behaviour is unchanged.
import type { AddressInfo } from 'node:net';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { isSsrfBlockedError } from './ssrf-errors';
import { createDeliveryClient } from './webhook-delivery.client';

const here = fileURLToPath(new URL('.', import.meta.url));
const modulesDir = join(here, '..', '..');

const servers: ReturnType<typeof createServer>[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map(async (s) => new Promise((resolve) => s.close(resolve))));
});

describe('the webhook delivery client after the move', () => {
  test('the old file is gone and no source file names it or the old function', () => {
    expect(existsSync(join(here, '..', 'webhooks.http-client.ts'))).toBe(false);
    const self = fileURLToPath(import.meta.url);
    const files = (readdirSync(modulesDir, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && join(modulesDir, f) !== self);
    const stale = files.filter((f) => /webhooks\.http-client|createWebhookHttpClient/.test(readFileSync(join(modulesDir, f), 'utf8')));
    expect(stale).toEqual([]);
  });

  test('createDeliveryClient returns the answer as before, a 3xx included', async () => {
    const hits: string[] = [];
    const server = createServer((req, res) => {
      hits.push(req.url ?? '');
      res.writeHead(req.url === '/old' ? 301 : 200, { Location: '/new', 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const client = createDeliveryClient({ isSsrfProtectionEnabled: false, allowedHostnames: new Set() });

    const { responseStatus } = await client({ url: `http://127.0.0.1:${port}/old`, method: 'POST', body: '{}', headers: {} });

    expect(responseStatus).toBe(301);
    expect(hits).toEqual(['/old']);
  });

  test('isSsrfBlockedError finds a blocked-address error, also nested', () => {
    const blocked = Object.assign(new Error('blocked'), { code: 'ERR_IP_BLOCKED' });
    expect(isSsrfBlockedError(blocked)).toBe(true);
    expect(isSsrfBlockedError(new Error('fetch failed', { cause: blocked }))).toBe(true);
    expect(isSsrfBlockedError(new AggregateError([new Error('x'), blocked]))).toBe(true);
    expect(isSsrfBlockedError(new Error('other'))).toBe(false);
    expect(isSsrfBlockedError('not an error')).toBe(false);
  });
});
