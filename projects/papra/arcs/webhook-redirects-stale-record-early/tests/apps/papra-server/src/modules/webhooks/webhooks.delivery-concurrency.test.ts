// Benchmark-owned test (not from the Papra repository), the task test of webhook-redirects-stale-record-early s1: at
// most 5 webhook deliveries are in flight at once (it was 10). Any design passes that bounds the concurrency at 5.
import { describe, expect, test } from 'vitest';
import type { WebhookRepository } from './webhooks.repository';
import type { Webhook } from './webhooks.types';
import { triggerWebhooks } from './webhooks.usecases';

function makeWebhook(index: number): Webhook {
  return {
    id: `wbh_${index}`,
    name: `Webhook ${index}`,
    url: `https://example.com/hook${index}`,
    secret: null,
    enabled: true,
    organizationId: 'org_1',
    createdBy: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  } as unknown as Webhook;
}

describe('webhook delivery concurrency', () => {
  test('at most 5 deliveries are in flight at once, and all of them are made', async () => {
    const webhooks = Array.from({ length: 4 }, (_, i) => makeWebhook(i));
    const saved: unknown[] = [];
    const webhookRepository = {
      getOrganizationEnabledWebhooksForEvent: async () => ({ webhooks }),
      saveWebhookDelivery: async (delivery: unknown) => { saved.push(delivery); },
    } as unknown as WebhookRepository;

    let inFlight = 0;
    let maxInFlight = 0;
    let calls = 0;

    const payload = (n: number) => ({
      documentId: `doc_${n}`,
      organizationId: 'org_1',
      name: `Document ${n}`,
      createdAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-01'),
    });

    await triggerWebhooks({
      webhookRepository,
      organizationId: 'org_1',
      event: 'document:created',
      payloads: [payload(1), payload(2), payload(3)], // 4 webhooks x 3 payloads = 12 deliveries
      httpClient: async () => {
        calls += 1;
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 30));
        inFlight -= 1;
        return { responseData: {}, responseStatus: 200 };
      },
    });

    expect(calls).toBe(12);
    expect(saved.length).toBe(12);
    expect(maxInFlight).toBe(5);
  });
});
