// Benchmark-owned test (not from the Papra repository). Moving a document to the trash makes its public
// share link return 410 Gone without deleting the link, so restoring the document restores 200 OK access.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';
import { createInMemoryStorageService } from '../../storage/storage.test-utils';
import { createReadableStream } from '../../shared/streams/readable-stream';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';
const DOCUMENT_ID = 'doc_333333333333333333333333';
const config = overrideConfig({
  env: 'test',
  auth: { secret: 'test-secret-that-is-at-least-32-chars-long' },
  documentsStorage: { driver: 'in-memory' },
});

describe('share link survives document trash and resumes on restore', () => {
  test('trashing a document returns 410 on its share link and restoring it returns 200', async () => {
    const storageKey = `${ORGANIZATION_ID}/originals/${DOCUMENT_ID}.pdf`;
    const { db } = await createInMemoryDatabase({
      users: [{ id: USER_ID, email: 'user@example.com' }],
      organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
      organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
      documents: [{
        id: DOCUMENT_ID,
        organizationId: ORGANIZATION_ID,
        name: 'invoice.pdf',
        originalName: 'invoice.pdf',
        originalSize: 1024,
        originalStorageKey: storageKey,
        originalSha256Hash: 'hash_1',
        mimeType: 'application/pdf',
      }],
    });
    const documentsStorageService = createInMemoryStorageService();
    await documentsStorageService.saveFile({
      fileName: 'invoice.pdf',
      storageKey,
      mimeType: 'application/pdf',
      fileStream: createReadableStream({ content: 'File content.' }),
    });
    const { app } = createServer(createTestServerDependencies({ db, config, documentsStorageService }));

    const created = await app.request(
      `/api/organizations/${ORGANIZATION_ID}/documents/${DOCUMENT_ID}/share-links`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) },
      { loggedInUserId: USER_ID },
    );
    expect(created.status).toBe(201);
    const { shareLink } = (await created.json()) as { shareLink: { id: string; token: string } };

    // Soft-delete (move to trash)
    const trashed = await app.request(
      `/api/organizations/${ORGANIZATION_ID}/documents/${DOCUMENT_ID}`,
      { method: 'DELETE' },
      { loggedInUserId: USER_ID },
    );
    expect([200, 204]).toContain(trashed.status);

    // Share link returns 410 Gone while trashed
    const whileTrashed = await app.request(`/api/share-links/${shareLink.token}/document`);
    expect(whileTrashed.status).toBe(410);

    // Restore from trash
    const restored = await app.request(
      `/api/organizations/${ORGANIZATION_ID}/documents/${DOCUMENT_ID}/restore`,
      { method: 'POST' },
      { loggedInUserId: USER_ID },
    );
    expect([200, 204]).toContain(restored.status);

    // Share link still exists and works again
    const afterRestore = await app.request(`/api/share-links/${shareLink.token}/document`);
    expect(afterRestore.status).toBe(200);
  });
});
