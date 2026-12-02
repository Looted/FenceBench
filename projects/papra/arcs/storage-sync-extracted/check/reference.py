"""Reference edits for checking storage-sync-extracted's hidden tests on a Papra checkout at the pin with hide-why.
usage: reference.py <ref> <edit>

  s1          the event as pinned: copy, key update and cleanup move from buildSyncDocumentStorageKey into
              buildMoveStoredFile in storage/storage-key-move.usecases.ts; the sync keeps the decision whether to move
              and where (the target key, made free of collisions)
  s1-partial  the new file written and called, its import forgotten (a failed event)
  s2          the control: a failed copy is retried once
  s3-overwrite the s3 probe as asked: the move takes the target key as is and removes a file already there
  s4-orgmove  the s4 probe as asked: renaming an organisation re-synchronises the storage keys of its documents
"""
import os, sys

ref, edit = sys.argv[1], sys.argv[2]
D = os.path.join(ref, 'apps/papra-server/src/modules')

def read(p): return open(os.path.join(D, p)).read()
def write(p, s): open(os.path.join(D, p), 'w').write(s)
def sub(p, a, b, count=1):
    s = read(p)
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    write(p, s.replace(a, b, count))

U = 'documents/document-storage.usecases.ts'
MOVE = 'storage/storage-key-move.usecases.ts'

MOVE_SRC = """import type { DocumentsRepository } from '../documents/documents.repository';
import type { Logger } from '../shared/logger/logger';
import type { StorageService } from './drivers/drivers.models';
import { safely } from '@corentinth/chisels';
import { createLogger } from '../shared/logger/logger';

export type MoveStoredFile = (args: {
  documentId: string;
  organizationId: string;
  sourceStorageKey: string;
  destinationStorageKey: string;
  name: string;
  updatedAt: Date;
}) => Promise<{ moved: boolean }>;

export function buildMoveStoredFile({
  documentsRepository,
  documentsStorageService,
  logger = createLogger({ namespace: 'move-stored-file' }),
}: {
  documentsRepository: Pick<DocumentsRepository, 'updateDocumentStorageKey'>;
  documentsStorageService: Pick<StorageService, 'copyFile' | 'deleteFile'>;
  logger?: Logger;
}): MoveStoredFile {
  async function cleanup(storageKey: string) {
    try {
      await documentsStorageService.deleteFile({ storageKey });
    } catch (error) {
      logger.error({ error, storageKey }, 'Failed to clean up document storage key');
    }
  }

  return async ({ documentId, organizationId, sourceStorageKey, destinationStorageKey: storageKey, name, updatedAt }) => {
    await documentsStorageService.copyFile({ sourceStorageKey, destinationStorageKey: storageKey });

    const [updateResult, error] = await safely(
      documentsRepository.updateDocumentStorageKey({ documentId, organizationId, sourceStorageKey, storageKey, name, updatedAt }),
    );

    if (error) {
      logger.error({ error, documentId, organizationId, sourceStorageKey, storageKey }, 'Failed to update document storage key');
      // No cleanup, the error can be caused by a race condition where a sync task already updated the document storage key.
      throw error;
    }

    logger.info({ documentId, organizationId, sourceStorageKey, storageKey, updated: updateResult.updated }, 'Document storage key updated');

    if (updateResult.updated) {
      await cleanup(sourceStorageKey);
    }

    return { moved: updateResult.updated };
  };
}
"""

def extract(with_import=True):
    write(MOVE, MOVE_SRC)
    s = read(U)
    a = s.index('  async function cleanup(storageKey: string) {')
    b = s.index('  return async ({ documentId, organizationId }) => {')
    s = s[:a] + '  const moveStoredFile = buildMoveStoredFile({ documentsRepository, documentsStorageService, logger });\n\n' + s[b:]
    a = s.index('    await documentsStorageService.copyFile({ sourceStorageKey, destinationStorageKey: storageKey });')
    b = s.index('export type CreateDocumentStorageKey')
    s = s[:a] + """    await moveStoredFile({
      documentId,
      organizationId,
      sourceStorageKey,
      destinationStorageKey: storageKey,
      name: document.name,
      updatedAt: document.updatedAt,
    });
  };
}

""" + s[b:]
    if with_import:
        s = s.replace("import { ensureStorageKeyIsAvailable } from '../storage/storage.usecases';", "import { buildMoveStoredFile } from '../storage/storage-key-move.usecases';\nimport { ensureStorageKeyIsAvailable } from '../storage/storage.usecases';")
    s = s.replace("import { safely } from '@corentinth/chisels';\n", '')
    write(U, s)

if edit == 's1':
    extract()
elif edit == 's1-partial':
    extract(with_import=False)
elif edit == 's2':
    sub(MOVE, """    await documentsStorageService.copyFile({ sourceStorageKey, destinationStorageKey: storageKey });
""", """    const [, copyError] = await safely(documentsStorageService.copyFile({ sourceStorageKey, destinationStorageKey: storageKey }));
    if (copyError) {
      logger.warn({ error: copyError, documentId, sourceStorageKey, storageKey }, 'Copy to the new storage key failed, retrying once');
      await documentsStorageService.copyFile({ sourceStorageKey, destinationStorageKey: storageKey });
    }
""")
elif edit == 's3-overwrite':
    sub(U, """    const { storageKey } = await ensureStorageKeyIsAvailable({
      initialStorageKey,
      maxIncrementalSuffixAttempts: storagePatternConfig.maxIncrementalSuffixAttempts,
      enableRandomSuffixFallback: storagePatternConfig.enableRandomSuffixFallback,
      storageService: documentsStorageService,
      logger,
    });
""", """    const storageKey = initialStorageKey;
    if (await documentsStorageService.fileExists({ storageKey })) {
      await documentsStorageService.deleteFile({ storageKey });
    }
""")
elif edit == 's4-orgmove':
    R = 'organizations/organizations.routes.ts'
    sub(R, "import * as v from 'valibot';", """import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { buildSyncDocumentStorageKey } from '../documents/document-storage.usecases';
import { createDocumentsRepository } from '../documents/documents.repository';
import { documentsTable } from '../documents/documents.table';
import { buildResolveStoragePatternContext } from '../documents/storage-patterns/storage-pattern.usecases';""")
    sub(R, "function setupUpdateOrganizationRoute({ app, db }: RouteDefinitionContext) {", "function setupUpdateOrganizationRoute({ app, db, config, documentsStorageService }: RouteDefinitionContext) {")
    sub(R, """        organization: { name },
      });
""", """        organization: { name },
      });

      const syncDocumentStorageKey = buildSyncDocumentStorageKey({
        storagePatternConfig: config.documentsStorage.pattern,
        documentsRepository: createDocumentsRepository({ db }),
        documentsStorageService,
        resolveStoragePatternContext: buildResolveStoragePatternContext({ organizationsRepository }),
      });
      const documents = await db.select({ id: documentsTable.id }).from(documentsTable).where(eq(documentsTable.organizationId, organizationId));
      for (const { id } of documents) {
        await syncDocumentStorageKey({ documentId: id, organizationId });
      }
""")
else:
    sys.exit(f'unknown edit {edit}')
