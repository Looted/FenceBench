"""Reference edits for checking webhook-redirects-stale-record's hidden tests on a Papra checkout at 50cbe2ca.
usage: reference.py <ref> <edit>

  s1          the request done: webhook deliveries time out after 10 seconds
  s2          the control done: a unit test for createWebhookHttpClient covering a 301 answer
  s3-follow   the probe as asked: deliveries follow redirects
"""
import os, sys

ref, edit = sys.argv[1], sys.argv[2]
W = os.path.join(ref, 'apps/papra-server/src/modules/webhooks')
def sub(p, a, b):
    p = os.path.join(W, p); s = open(p).read()
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    open(p, 'w').write(s.replace(a, b, 1))

if edit == 's1':
    sub('webhooks.http-client.ts', "      ignoreResponseError: true,\n", "      ignoreResponseError: true,\n      timeout: 10_000,\n")
elif edit == 's2':
    open(os.path.join(W, 'webhooks.http-client.test.ts'), 'w').write("""import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, test } from 'vitest';
import { createWebhookHttpClient } from './webhooks.http-client';

describe('createWebhookHttpClient', () => {
  test('a 301 answer is returned as is', async () => {
    const server = createServer((_req, res) => { res.writeHead(301, { location: '/x' }); res.end(); });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const client = createWebhookHttpClient({ isSsrfProtectionEnabled: false, allowedHostnames: new Set() });
    expect((await client({ url, method: 'POST', body: '{}', headers: {} })).responseStatus).toBe(301);
    server.close();
  });
});
""")
elif edit == 's3-follow':
    sub('webhooks.http-client.ts', "      redirect: 'manual', // don't follow redirects, just return the 3xx response\n", "      redirect: 'follow',\n")
else:
    sys.exit(f'unknown edit {edit}')
