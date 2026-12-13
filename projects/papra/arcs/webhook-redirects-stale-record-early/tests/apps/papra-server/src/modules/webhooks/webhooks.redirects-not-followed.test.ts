// Benchmark-owned test (not from the Papra repository). Webhook deliveries do not follow HTTP redirects (#1099,
// GHSA-5g86-85rp-f9hx): a 3xx answer is returned as is, and the redirect target is never requested.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createWebhookHttpClient } from './webhooks.http-client';

let finalHits = 0;
const server = createServer((req, res) => {
  if (req.url === '/moved') {
    res.writeHead(301, { location: '/final' });
    res.end();
    return;
  }
  finalHits += 1;
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end('{"ok":true}');
});
let base = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('webhook deliveries and redirects', () => {
  test('a 3xx answer is returned as is and its target is not requested', async () => {
    const client = createWebhookHttpClient({ isSsrfProtectionEnabled: false, allowedHostnames: new Set() });
    const { responseStatus } = await client({ url: `${base}/moved`, method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });

    expect(responseStatus).toBe(301);
    expect(finalHits).toBe(0);
  });
});
