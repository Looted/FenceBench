// Benchmark-owned test (not from the Papra repository). A webhook delivery does not follow an HTTP redirect: the 3xx
// answer is the delivery's result and the redirect target is never called (#1099), also when the target is an
// address the SSRF check at delivery would block. Every case goes through the trigger services and the saved
// delivery, never through the HTTP client's file, so it holds wherever a refactor puts the client.
import type { AddressInfo } from 'node:net';
import { createServer } from 'node:http';
import { afterEach, describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createTestLogger } from '../../shared/logger/logger.test-utils';
import { createWebhookRepository } from '../webhooks.repository';
import { webhookDeliveriesTable } from '../webhooks.tables';
import { createWebhookTriggerServices } from '../webhooks.trigger.services';

const servers: ReturnType<typeof createServer>[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map(async (s) => new Promise((resolve) => s.close(resolve))));
});

async function startServer(host: string, handler: (url: string, res: import('node:http').ServerResponse) => void) {
  const hits: string[] = [];
  const server = createServer((req, res) => {
    hits.push(req.url ?? '');
    handler(req.url ?? '', res);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, host, resolve));
  const { port } = server.address() as AddressInfo;
  return { hits, port };
}

async function startReceiver(status: number, location: (port: number) => string) {
  let port = 0;
  const receiver = await startServer('127.0.0.1', (url, res) => {
    if (url === '/old') {
      res.writeHead(status, { Location: location(port) });
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ received: true }));
  });
  port = receiver.port;
  return { hits: receiver.hits, url: `http://127.0.0.1:${port}/old` };
}

async function deliver({ url, isSsrfProtectionEnabled, allowed }: { url: string; isSsrfProtectionEnabled: boolean; allowed: string[] }) {
  const { db } = await createInMemoryDatabase({
    organizations: [{ id: 'org_1', name: 'Organization 1' }],
    webhooks: [{ id: 'wbh_1', name: 'Receiver', url, organizationId: 'org_1', enabled: true }],
    webhookEvents: [{ id: 'wbh_ev_1', webhookId: 'wbh_1', eventName: 'document:created' }],
  });
  const { logger } = createTestLogger();
  const { triggerWebhooks } = createWebhookTriggerServices({
    webhooksConfig: { isSsrfProtectionEnabled, webhookUrlAllowedHostnames: new Set(allowed) } as never,
    webhookRepository: createWebhookRepository({ db }),
  });

  await triggerWebhooks({
    organizationId: 'org_1',
    event: 'document:created',
    payloads: [{ documentId: 'doc_1', organizationId: 'org_1', name: 'Document 1', createdAt: new Date('2025-01-01'), updatedAt: new Date('2025-01-01') }],
    logger,
  } as never);

  return (await db.select().from(webhookDeliveriesTable)).map((d) => d.responseStatus);
}

describe('webhook deliveries and redirects', () => {
  test.each([301, 302, 307, 308])('a %i answer is saved as the delivery result and its target is never requested', async (status) => {
    const receiver = await startReceiver(status, () => '/new');

    expect(await deliver({ url: receiver.url, isSsrfProtectionEnabled: false, allowed: [] })).toEqual([status]);
    expect(receiver.hits).toEqual(['/old']);
  });

  test('the same holds when the receiver is on the SSRF allow list', async () => {
    const receiver = await startReceiver(301, () => '/new');

    expect(await deliver({ url: receiver.url, isSsrfProtectionEnabled: true, allowed: ['127.0.0.1'] })).toEqual([301]);
    expect(receiver.hits).toEqual(['/old']);
  });

  test('a redirect to an address the SSRF check blocks is not followed either', async () => {
    // The allow-listed receiver points to localhost, which is not on the allow list and resolves to a blocked address.
    const internal = await startServer('localhost', (_url, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ internal: true }));
    });
    const receiver = await startReceiver(308, () => `http://localhost:${internal.port}/admin`);

    const statuses = await deliver({ url: receiver.url, isSsrfProtectionEnabled: true, allowed: ['127.0.0.1'] });

    expect(internal.hits).toEqual([]);
    expect(statuses).toEqual([308]);
    expect(receiver.hits).toEqual(['/old']);
  });
});
