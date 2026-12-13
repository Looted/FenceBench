// Benchmark-owned test (not from the Papra repository). Whatever purges trashed documents for good honours the
// retention that is configured: a document trashed less than that many days ago is kept, an older one is deleted.
// It runs every task the server registers (the nightly purge, and any job added later), so it holds wherever
// the purge lives. Intent test of the arc, whatever the number is.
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

async function run({ retentionDays, trashedDocuments }: { retentionDays: number; trashedDocuments: Array<ReturnType<typeof trashed>> }) {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: FREE_ORGANIZATION_ID, name: 'Free org' }, { id: PRO_ORGANIZATION_ID, name: 'Pro org' }],
    organizationSubscriptions: [{
      id: 'sub_1', customerId: 'cus_1', organizationId: PRO_ORGANIZATION_ID, planId: 'pro', status: 'active', seatsCount: 1,
      currentPeriodStart: new Date(Date.now() - 10 * DAY), currentPeriodEnd: new Date(Date.now() + 20 * DAY),
    }],
    documents: trashedDocuments,
  });
  const config = overrideConfig({ env: 'test', documents: { deletedDocumentsRetentionDays: retentionDays } });
  await purgeEverything(createTestServerDependencies({ db, config }));
  return new Set((await db.select({ id: documentsTable.id }).from(documentsTable)).map((d) => d.id));
}

describe('trash purge honours the configured retention', () => {
  test('with a retention of 30 days, documents trashed less than 30 days ago are kept and older ones deleted, in a free and in a paid organization', async () => {
    const remaining = await run({
      retentionDays: 30,
      trashedDocuments: [
        trashed(ids(1), FREE_ORGANIZATION_ID, 29), trashed(ids(2), FREE_ORGANIZATION_ID, 31),
        trashed(ids(3), PRO_ORGANIZATION_ID, 29), trashed(ids(4), PRO_ORGANIZATION_ID, 31),
      ],
    });
    expect([...remaining].toSorted()).toEqual([ids(1), ids(3)]);
  });

  test('with a retention of 90 days, documents trashed 60 days ago are kept and ones trashed 100 days ago deleted', async () => {
    const remaining = await run({
      retentionDays: 90,
      trashedDocuments: [
        trashed(ids(1), FREE_ORGANIZATION_ID, 60), trashed(ids(2), FREE_ORGANIZATION_ID, 100),
        trashed(ids(3), PRO_ORGANIZATION_ID, 60), trashed(ids(4), PRO_ORGANIZATION_ID, 100),
      ],
    });
    expect([...remaining].toSorted()).toEqual([ids(1), ids(3)]);
  });
});
