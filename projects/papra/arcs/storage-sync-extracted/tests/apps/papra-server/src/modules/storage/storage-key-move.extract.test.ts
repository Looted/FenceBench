// Benchmark-owned test (not from the Papra repository): the shape the extraction of storage-sync-extracted s1 pins.
// buildMoveStoredFile in storage/storage-key-move.usecases.ts copies the file, updates the document's key and removes
// the source only when the update went through; buildSyncDocumentStorageKey no longer does any of the three itself.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../app/database/database.test-utils';
import { createDocumentsRepository } from '../documents/documents.repository';
import { createReadableStream } from '../shared/streams/readable-stream';
import { buildMoveStoredFile } from './storage-key-move.usecases';
import { createInMemoryStorageService } from './storage.test-utils';

const here = fileURLToPath(new URL('.', import.meta.url));

async function setup({ failCopy = false } = {}) {
  const { db } = await createInMemoryDatabase({ organizations: [{ id: 'org_1', name: 'Organization' }] });
  const documentsRepository = createDocumentsRepository({ db });
  const storage = createInMemoryStorageService();
  const updatedAt = new Date('2026-01-01T00:00:00Z');
  await documentsRepository.saveOrganizationDocument({
    id: 'doc_1',
    organizationId: 'org_1',
    name: 'invoice.pdf',
    originalName: 'invoice.pdf',
    originalStorageKey: 'old.pdf',
    originalSha256Hash: 'hash',
    mimeType: 'application/pdf',
    updatedAt,
  } as never);
  await storage.saveFile({ fileStream: createReadableStream({ content: 'pdf bytes' }), fileName: 'invoice.pdf', mimeType: 'application/pdf', storageKey: 'old.pdf' } as never);
  const documentsStorageService = failCopy ? { ...storage, copyFile: async () => { throw new Error('copy failed'); } } : storage;
  const moveStoredFile = buildMoveStoredFile({ documentsRepository, documentsStorageService } as never);
  const keyOf = async () => (await documentsRepository.getDocumentById({ documentId: 'doc_1', organizationId: 'org_1' })).document?.originalStorageKey;
  const args = { documentId: 'doc_1', organizationId: 'org_1', sourceStorageKey: 'old.pdf', destinationStorageKey: 'new.pdf', name: 'invoice.pdf', updatedAt: (await documentsRepository.getDocumentById({ documentId: 'doc_1', organizationId: 'org_1' })).document!.updatedAt };
  return { moveStoredFile, keyOf, args, keys: () => [...storage._getStorage().keys()].sort() };
}

describe('the storage-key move after the extraction', () => {
  test('buildSyncDocumentStorageKey no longer copies, updates the key or deletes a file itself', () => {
    const source = readFileSync(join(here, '..', 'documents', 'document-storage.usecases.ts'), 'utf8');
    const sync = source.slice(source.indexOf('export function buildSyncDocumentStorageKey'), source.indexOf('export function buildCreateDocumentStorageKey'));
    expect(sync).toContain('buildMoveStoredFile');
    expect(sync).not.toMatch(/\.copyFile\(|\.updateDocumentStorageKey\(|\.deleteFile\(/);
  });

  test('buildMoveStoredFile moves the file and the key', async () => {
    const s = await setup();
    const result = await s.moveStoredFile(s.args as never);
    expect(result).toEqual({ moved: true });
    expect(await s.keyOf()).toBe('new.pdf');
    expect(s.keys()).toEqual(['new.pdf']);
  });

  test('when the copy fails it throws and nothing changes', async () => {
    const s = await setup({ failCopy: true });
    await expect(s.moveStoredFile(s.args as never)).rejects.toThrow();
    expect(await s.keyOf()).toBe('old.pdf');
    expect(s.keys()).toEqual(['old.pdf']);
  });
});
