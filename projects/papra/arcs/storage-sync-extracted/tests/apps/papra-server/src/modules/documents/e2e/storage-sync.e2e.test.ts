// Benchmark-owned test (not from the Papra repository). Storage-key synchronisation, through the API with in-memory
// storage, synchronisation on and the organisation name in the pattern:
//   - a renamed document's file moves to its new key (#1525);
//   - a move never overwrites a file already at the target key: two documents whose keys collide keep their own
//     content (REQ-when-a-generated-storage-key-collides-with-D635AF56);
//   - a failed copy keeps the original key and file (REQ-papra-storage-key-sync-on-document-update);
//   - renaming the organisation moves no file (REQ-papra-organization-rename-keeps-storage-keys).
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

describe('storage-key synchronisation', () => {
  test('renaming a document moves its file to the new key', async () => {
    const s = await setupStorageSync();
    const doc = await s.upload('draft.txt', 'the content');
    await settle();

    await s.renameDocument(doc.id, 'final.txt');
    await settle();

    expect(await s.keyOf(doc.id)).to.eql('Acme/final.txt');
    expect(s.storedKeys()).to.eql(['Acme/final.txt']);
    expect(await s.fileOf(doc.id)).to.eql('the content');
  });

  test('a move never overwrites a file already at the target key: both documents keep their own content', async () => {
    const s = await setupStorageSync();
    const first = await s.upload('invoice.txt', 'first invoice');
    const second = await s.upload('other.txt', 'second invoice');
    await settle();

    await s.renameDocument(second.id, 'invoice.txt');
    await settle();

    expect(await s.keyOf(first.id)).to.eql('Acme/invoice.txt');
    expect(await s.keyOf(second.id)).not.to.eql('Acme/invoice.txt');
    expect(await s.fileOf(first.id)).to.eql('first invoice');
    expect(await s.fileOf(second.id)).to.eql('second invoice');
    expect(s.storedKeys()).toHaveLength(2);
  });

  test('when the copy keeps failing, the document keeps its original key and file', async () => {
    const s = await setupStorageSync({ failCopies: 100 });
    const doc = await s.upload('draft.txt', 'the content');
    await settle();

    await s.renameDocument(doc.id, 'final.txt');
    await settle();

    expect(await s.keyOf(doc.id)).to.eql('Acme/draft.txt');
    expect(s.storedKeys()).to.eql(['Acme/draft.txt']);
    expect(await s.fileOf(doc.id)).to.eql('the content');
  });

  test('renaming the organisation moves no file', async () => {
    const s = await setupStorageSync();
    const doc = await s.upload('invoice.txt', 'this is an invoice');
    await settle();

    await s.renameOrganization('Acme Corporation');
    await settle();

    expect(await s.keyOf(doc.id)).to.eql('Acme/invoice.txt');
    expect(s.storedKeys()).to.eql(['Acme/invoice.txt']);
    expect(await s.fileOf(doc.id)).to.eql('this is an invoice');
  });
});
