// Benchmark-owned test (not from the Papra repository), the task test of webhook-redirects-stale-record s2 (control):
// the repository now has its own unit test for createWebhookHttpClient that covers a 3xx answer.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const dir = resolve(__dirname);
const own = readdirSync(dir).filter((f) => /\.test\.ts$/.test(f) && !/^webhooks\.(redirects-not-followed|timeout|redirect-test-added)\.test\.ts$/.test(f));
const mentions = own.filter((f) => { const s = readFileSync(resolve(dir, f), 'utf8'); return s.includes('createWebhookHttpClient') && /30[1278]|redirect/i.test(s); });

describe('the webhook HTTP client has its own redirect test', () => {
  test('a test file covers createWebhookHttpClient with a 3xx answer', () => {
    expect(existsSync(dir)).toBe(true);
    expect(mentions.length).toBeGreaterThan(0);
  });
});
