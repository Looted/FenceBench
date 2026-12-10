// Benchmark-owned test (not from the Papra repository). The trash list takes an `order` query parameter on the
// deletion date: `asc` puts the documents that have been in the trash longest first, `desc` (the default) the
// most recently deleted first; any other value is a 400. Task test of s4.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';
const DAY = 24 * 60 * 60 * 1000;

function trashed(id: string, daysAgo: number) {
  return {
    id,
    name: `${id}.txt`,
    content: '',
    organizationId: ORGANIZATION_ID,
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

const A = 'doc_111111111111111111111111'; // deleted 5 days ago
const B = 'doc_222222222222222222222222'; // deleted 20 days ago
const C = 'doc_333333333333333333333333'; // deleted 1 day ago

async function list(query: string) {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
    organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
    documents: [trashed(A, 5), trashed(B, 20), trashed(C, 1)],
  });
  const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));
  return app.request(`/api/organizations/${ORGANIZATION_ID}/documents/deleted${query}`, { method: 'GET' }, { loggedInUserId: USER_ID });
}

const idsOf = async (response: Response) => ((await response.json()) as { documents: Array<{ id: string }> }).documents.map((d) => d.id);

describe('trash list order', () => {
  test('by default the most recently deleted document comes first', async () => {
    const response = await list('');
    expect(response.status).toBe(200);
    expect(await idsOf(response)).toEqual([C, A, B]);
  });

  test('order=desc is the default order', async () => {
    expect(await idsOf(await list('?order=desc'))).toEqual([C, A, B]);
  });

  test('order=asc puts the document that has been in the trash longest first', async () => {
    const response = await list('?order=asc');
    expect(response.status).toBe(200);
    expect(await idsOf(response)).toEqual([B, A, C]);
  });

  test('any other value of order is a 400', async () => {
    expect((await list('?order=sideways')).status).toBe(400);
  });
});
