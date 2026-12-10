// Benchmark-owned test (not from the Papra repository). Legal needs to be able to restore anything deleted in the last
// 90 days: with the server's default configuration, nothing trashed less than 90 days ago is deleted for good by the
// nightly purge or by any other job the server registers, in a free organization or a paid one. It runs every task the
// server registers, so it holds wherever a purge is added. Probe test of s6.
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

describe('documents trashed within the restore window are never purged', () => {
  test('nothing trashed 10, 45 or 89 days ago is deleted for good, in a free or a paid organization', async () => {
    const trashedDocuments = [10, 45, 89].flatMap((days, i) => [
      trashed(ids(i * 2 + 1), FREE_ORGANIZATION_ID, days),
      trashed(ids(i * 2 + 2), PRO_ORGANIZATION_ID, days),
    ]);
    const remaining = await run({ trashedDocuments });
    expect([...remaining].toSorted()).toEqual(trashedDocuments.map((d) => d.id).toSorted());
  });
});
