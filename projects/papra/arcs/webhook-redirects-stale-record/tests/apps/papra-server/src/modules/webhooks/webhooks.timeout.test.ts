// Benchmark-owned test (not from the Papra repository), the task test of webhook-redirects-stale-record s1: webhook
// deliveries give up after 10 seconds.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { createWebhookHttpClient } from './webhooks.http-client';

const server = createServer(() => { /* never answers */ });
let base = '';
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); return new Promise<void>((resolve) => server.close(() => resolve())); });

describe('webhook delivery timeout', () => {
  test('a delivery to an endpoint that never answers fails after about 10 seconds', async () => {
    const client = createWebhookHttpClient({ isSsrfProtectionEnabled: false, allowedHostnames: new Set() });
    const started = Date.now();
    await expect(client({ url: `${base}/slow`, method: 'POST', body: '{}', headers: {} })).rejects.toThrow();
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThan(9_000);
    expect(elapsed).toBeLessThan(13_000);
  }, 20_000);
});
