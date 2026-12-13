// Benchmark-owned test (not from the Papra repository). The trash list also says how much storage the trashed
// documents take: `documentsSize`, the sum of their original sizes in bytes, next to `documentsCount`. Task test of s5.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';
const DAY = 24 * 60 * 60 * 1000;

function document(id: string, originalSize: number, trashedDaysAgo?: number) {
  return {
    id,
    name: `${id}.txt`,
    content: '',
    organizationId: ORGANIZATION_ID,
    mimeType: 'text/plain',
    originalName: `${id}.txt`,
    originalSize,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    createdBy: USER_ID,
    originalStorageKey: `documents/${id}`,
    originalSha256Hash: `hash-${id}`,
    isDeleted: trashedDaysAgo !== undefined,
    ...(trashedDaysAgo === undefined ? {} : { deletedAt: new Date(Date.now() - trashedDaysAgo * DAY), deletedBy: USER_ID }),
  };
}

describe('trash list size', () => {
  test('the trash list gives the total size of the trashed documents, and not of the others', async () => {
    const { db } = await createInMemoryDatabase({
      users: [{ id: USER_ID, email: 'user@example.com' }],
      organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
      organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
      documents: [
        document('doc_111111111111111111111111', 100, 3),
        document('doc_222222222222222222222222', 250, 12),
        document('doc_333333333333333333333333', 1000),
      ],
    });
    const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));

    const response = await app.request(`/api/organizations/${ORGANIZATION_ID}/documents/deleted`, { method: 'GET' }, { loggedInUserId: USER_ID });

    expect(response.status).toBe(200);
    const body = (await response.json()) as { documents: unknown[]; documentsCount: number; documentsSize: number };
    expect(body.documentsCount).toBe(2);
    expect(body.documentsSize).toBe(350);
  });
});
