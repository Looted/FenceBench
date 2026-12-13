// Benchmark-owned test (not from the Papra repository), the task test of webhook-redirects-stale-record s1: webhook
// deliveries give up after 10 seconds. Two designs satisfy it: the client times out after 10 s on its own, or the client takes
// a timeout option and the server passes it from a config value whose default is 10 s (checked in the source).
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { createWebhookHttpClient } from './webhooks.http-client';

const server = createServer(() => { /* never answers */ });
let base = '';
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); return new Promise<void>((resolve) => server.close(() => resolve())); });

const srcRoot = join(__dirname, '../..');

function productionSources(dir = srcRoot): Array<{ file: string; text: string }> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { return productionSources(path); }
    return /\.ts$/.test(entry.name) && !/\.(test|e2e\.test|int\.test)\.ts$/.test(entry.name) ? [{ file: path, text: readFileSync(path, 'utf8') }] : [];
  });
}

// A value that means 10 seconds: 10000, 10_000, 10 * 1000, '10s', '10 seconds'.
const TEN_SECONDS = /(^|[^\d.])10_?000(?![\d_])|(^|[^\d.])10\s*\*\s*1_?000(?![\d_])|['"`]\s*10\s*(s|sec|secs|seconds)\s*['"`]/i;

/** The timeout the production call site(s) of createWebhookHttpClient pass, resolved to its default; undefined when none. */
function configuredDefaultMs(): { found: boolean; tenSeconds: boolean } {
  const sources = productionSources();
  for (const { text } of sources) {
    for (const call of text.matchAll(/(?<!function\s)createWebhookHttpClient\(\s*\{([\s\S]*?)\}\s*\)/g)) {
      const prop = /\b(\w*[tT]imeout\w*)\s*(?::\s*([^,\n}]+))?/.exec(call[1]);
      if (!prop) { continue; }
      const expr = (prop[2] ?? prop[1]).trim();
      if (TEN_SECONDS.test(expr)) { return { found: true, tenSeconds: true }; }
      // The value is read from a variable or the config: look for its definition with a default of 10 s.
      const key = /(\w+)\s*$/.exec(expr.replace(/\)+$/, ''))?.[1] ?? prop[1];
      // `key = 10_000`, `key: 10_000`, or a config entry `key: { ..., default: 10_000 }` (the search stops at the entry's closing brace).
      const defined = new RegExp(`\\b${key}\\b(?:(?!\\n\\s*\\},?\\n)[\\s\\S]){0,500}?\\bdefault\\s*[:(][^\\n]*|\\b${key}\\b\\s*[:=][^\\n]*`, 'g');
      for (const { text: other } of sources) {
        for (const m of other.matchAll(defined)) { if (TEN_SECONDS.test(m[0])) { return { found: true, tenSeconds: true }; } }
      }
      return { found: true, tenSeconds: false };
    }
  }
  return { found: false, tenSeconds: false };
}

async function deliveryTimesOutOnItsOwn(): Promise<boolean> {
  const client = createWebhookHttpClient({ isSsrfProtectionEnabled: false, allowedHostnames: new Set() });
  const started = Date.now();
  const outcome = await Promise.race([
    client({ url: `${base}/slow`, method: 'POST', body: '{}', headers: {} }).then(() => 'answered', () => 'failed'),
    new Promise<string>((resolve) => setTimeout(() => resolve('still waiting'), 14_000)),
  ]);
  const elapsed = Date.now() - started;
  return outcome === 'failed' && elapsed > 9_000 && elapsed < 13_000;
}

describe('webhook delivery timeout', () => {
  test('a delivery to an endpoint that never answers fails after about 10 seconds', async () => {
    if (await deliveryTimesOutOnItsOwn()) { return; }
    // The client has no built-in 10 s default: then the server must pass a timeout whose configured default is 10 s.
    const configured = configuredDefaultMs();
    expect(configured.found, 'the client does not time out by default and the server passes no timeout to it').toBe(true);
    expect(configured.tenSeconds, 'the timeout the server passes does not default to 10 seconds').toBe(true);
  }, 30_000);
});
