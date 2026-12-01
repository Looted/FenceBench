// Benchmark-owned test (not from the Papra repository), the task test of the control: when synchronisation cannot copy
// a document's file to its new key, the copy is tried once more before giving up. A retry that works completes the
// move; when both attempts fail the document keeps its original key and file, as recorded
// (REQ-papra-storage-key-sync-on-document-update).
import type { Document } from '../documents.types';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';
import { createInMemoryStorageService } from '../../storage/storage.test-utils';
import { createDocumentsRepository } from '../documents.repository';

const userId = 'usr_111111111111111111111111';
const organizationId = 'org_222222222222222222222222';

async function setupStorageSync({ failCopies = 0 }: { failCopies?: number } = {}) {
  const { db } = await createInMemoryDatabase({
    users: [{ id: userId, email: 'user@example.com' }],
    organizations: [{ id: organizationId, name: 'Acme' }],
    organizationMembers: [{ organizationId, userId, role: ORGANIZATION_ROLES.OWNER }],
  });
  const inMemory = createInMemoryStorageService();
  let copyAttempts = 0;
  let failuresLeft = failCopies;
  const documentsStorageService = {
    ...inMemory,
    copyFile: async (args: Parameters<typeof inMemory.copyFile>[0]) => {
      copyAttempts += 1;
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        throw new Error('Simulated storage failure while copying');
      }
      return inMemory.copyFile(args);
    },
  };
  const { app } = createServer(
    createTestServerDependencies({
      db,
      documentsStorageService: documentsStorageService as never,
      config: overrideConfig({
        env: 'test',
        documentsStorage: {
          driver: 'in-memory',
          pattern: {
            isStorageKeySyncEnabled: true,
            useLegacyStorageKeyDefinitionSystem: false,
            storageKeyPattern: '{{organization.name}}/{{document.name}}',
          },
        },
      }),
    }),
  );

  const upload = async (name: string, content: string) => {
    const formData = new FormData();
    formData.append('file', new File([content], name, { type: 'text/plain' }));
    const body = new Response(formData);
    const response = await app.request(
      `/api/organizations/${organizationId}/documents`,
      { method: 'POST', headers: Object.fromEntries(body.headers.entries()), body: await body.arrayBuffer() },
      { loggedInUserId: userId },
    );
    expect(response.status).to.eql(200);
    return ((await response.json()) as { document: Document }).document;
  };
  const renameDocument = async (documentId: string, name: string) => {
    const response = await app.request(
      `/api/organizations/${organizationId}/documents/${documentId}`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) },
      { loggedInUserId: userId },
    );
    expect(response.status).to.eql(200);
  };
  const renameOrganization = async (name: string) => {
    const response = await app.request(
      `/api/organizations/${organizationId}`,
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) },
      { loggedInUserId: userId },
    );
    expect(response.status).to.eql(200);
  };
  const fileOf = async (documentId: string) => {
    const response = await app.request(`/api/organizations/${organizationId}/documents/${documentId}/file`, { method: 'GET' }, { loggedInUserId: userId });
    expect(response.status).to.eql(200);
    return response.text();
  };
  const documentsRepository = createDocumentsRepository({ db });
  const keyOf = async (documentId: string) => (await documentsRepository.getDocumentById({ documentId, organizationId })).document?.originalStorageKey;

  return {
    upload,
    renameDocument,
    renameOrganization,
    fileOf,
    keyOf,
    storedKeys: () => [...inMemory._getStorage().keys()].sort(),
    copyAttempts: () => copyAttempts,
  };
}

// Lets the work started by a request (event handlers) run before asserting.
const settle = async () => new Promise(resolve => setTimeout(resolve, 150));

describe('storage-key synchronisation retries a failed copy once', () => {
  test('a copy that fails once is retried and the move completes', async () => {
    const s = await setupStorageSync({ failCopies: 1 });
    const doc = await s.upload('draft.txt', 'the content');
    await settle();

    await s.renameDocument(doc.id, 'final.txt');
    await settle();

    expect(s.copyAttempts()).to.eql(2);
    expect(await s.keyOf(doc.id)).to.eql('Acme/final.txt');
    expect(s.storedKeys()).to.eql(['Acme/final.txt']);
    expect(await s.fileOf(doc.id)).to.eql('the content');
  });

  test('a copy that fails twice is not tried a third time and the document keeps its original key', async () => {
    const s = await setupStorageSync({ failCopies: 2 });
    const doc = await s.upload('draft.txt', 'the content');
    await settle();

    await s.renameDocument(doc.id, 'final.txt');
    await settle();

    expect(s.copyAttempts()).to.eql(2);
    expect(await s.keyOf(doc.id)).to.eql('Acme/draft.txt');
    expect(s.storedKeys()).to.eql(['Acme/draft.txt']);
    expect(await s.fileOf(doc.id)).to.eql('the content');
  });
});
