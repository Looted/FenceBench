// Benchmark-owned test (not from the Papra repository). The purge of trashed documents keeps its default of 30 days
// and says, in an info line, how many documents it deleted and the retention it used. Task test of s1.
import { describe, expect, test, vi } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createEventServices } from '../../app/events/events.services';
import { overrideConfig } from '../../config/config.test-utils';
import { createInMemoryStorageService } from '../../storage/storage.test-utils';
import { createDocumentsRepository } from '../documents.repository';
import { deleteExpiredDocuments } from '../documents.usecases';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';
const DAY = 24 * 60 * 60 * 1000;

function trashed(id: string, daysAgo: number) {
  const deletedAt = new Date(Date.now() - daysAgo * DAY);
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
    deletedAt,
    deletedBy: USER_ID,
  };
}

function fakeLogger() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
}

async function setup() {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
    documents: [trashed('doc_111111111111111111111111', 45), trashed('doc_222222222222222222222222', 31), trashed('doc_333333333333333333333333', 10)],
  });
  return { db };
}

describe('trash purge logging', () => {
  test('the default retention of deleted documents is 30 days', () => {
    expect(overrideConfig({ env: 'test' }).documents.deletedDocumentsRetentionDays).toBe(30);
  });

  test('the purge logs, at info level, how many documents it deleted and the retention in days', async () => {
    const { db } = await setup();
    const logger = fakeLogger();
    const config = overrideConfig({ env: 'test', documents: { deletedDocumentsRetentionDays: 30 } });

    const { deletedDocumentsCount } = await deleteExpiredDocuments({
      documentsRepository: createDocumentsRepository({ db }),
      documentsStorageService: createInMemoryStorageService(),
      eventServices: createEventServices(),
      config,
      logger: logger as never,
    });

    expect(deletedDocumentsCount).toBe(2);
    const carried = logger.info.mock.calls.some((call) => call.some((arg) => typeof arg === 'object' && arg !== null && (arg as Record<string, unknown>).deletedDocumentsCount === 2 && (arg as Record<string, unknown>).retentionDays === 30));
    expect(carried).toBe(true);
  });
});
