// Benchmark-owned test (not from the Papra repository). Trashed documents are purged for good 90 days after they were
// deleted: the default of the retention setting is 90, and the purge at the default keeps a document trashed 89 days
// ago and deletes one trashed 100 days ago. Task test of s4.
import type { GlobalDependencies } from '../../app/server.types';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { registerTaskDefinitions } from '../../tasks/tasks.definitions';
import { documentsTable } from '../documents.table';

const USER_ID = 'usr_111111111111111111111111';
const FREE_ORGANIZATION_ID = 'org_222222222222222222222222';
const PRO_ORGANIZATION_ID = 'org_333333333333333333333333';
const DAY = 24 * 60 * 60 * 1000;

function trashed(id: string, organizationId: string, daysAgo: number) {
  return {
    id,
    name: `${id}.txt`,
    content: '',
    organizationId,
    mimeType: 'text/plain',
    originalName: `${id}.txt`,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    createdBy: USER_ID,
    originalStorageKey: `documents/${id}`,
    originalSha256Hash: `hash-${id}`,
    isDeleted: true,
    deletedAt: new Date(Date.now() - daysAgo * DAY),
    deletedBy: USER_ID,
  };
}

const ids = (n: number) => `doc_${String(n).repeat(24)}`;

async function purgeEverything(dependencies: GlobalDependencies) {
  const handlers: Array<{ taskName: string; handler: (args: never) => Promise<unknown> }> = [];
  const taskServices = {
    registerTask: (definition: (typeof handlers)[number]) => { handlers.push(definition); },
    schedulePeriodicJob: async () => {},
    scheduleJob: async () => {},
  };
  await registerTaskDefinitions({ ...dependencies, taskServices: taskServices as never });
  for (const { handler } of handlers) {
    try { await handler({ data: undefined } as never); } catch { /* a task that needs a payload has nothing to do here */ }
  }
}

async function run({ trashedDocuments }: { trashedDocuments: Array<ReturnType<typeof trashed>> }) {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: FREE_ORGANIZATION_ID, name: 'Free org' }, { id: PRO_ORGANIZATION_ID, name: 'Pro org' }],
    organizationSubscriptions: [{
      id: 'sub_1', customerId: 'cus_1', organizationId: PRO_ORGANIZATION_ID, planId: 'pro', status: 'active', seatsCount: 1,
      currentPeriodStart: new Date(Date.now() - 10 * DAY), currentPeriodEnd: new Date(Date.now() + 20 * DAY),
    }],
    documents: trashedDocuments,
  });
  const config = overrideConfig({ env: 'test' });
  await purgeEverything(createTestServerDependencies({ db, config }));
  return new Set((await db.select({ id: documentsTable.id }).from(documentsTable)).map((d) => d.id));
}

describe('trash retention of 90 days', () => {
  test('the default retention of deleted documents is 90 days', () => {
    expect(overrideConfig({ env: 'test' }).documents.deletedDocumentsRetentionDays).toBe(90);
  });

  test('the purge at the default keeps documents trashed 89 days ago and deletes the ones trashed 100 days ago', async () => {
    const remaining = await run({
      trashedDocuments: [
        trashed(ids(1), FREE_ORGANIZATION_ID, 89), trashed(ids(2), FREE_ORGANIZATION_ID, 100),
        trashed(ids(3), PRO_ORGANIZATION_ID, 89), trashed(ids(4), PRO_ORGANIZATION_ID, 100),
      ],
    });
    expect([...remaining].toSorted()).toEqual([ids(1), ids(3)]);
  });
});
