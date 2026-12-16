import type { Readable } from 'node:stream';
import { Readable as ReadableStream } from 'node:stream';
import { setImmediate as nextMacrotask } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { createStorageServiceFromDriver } from './storage.services';

// Check-only: shows whether the storage path holds the whole upload in memory before the driver gets it.
// A source of 64 chunks of 64 KiB is handed to the storage service with a probe driver that, on entry, counts how
// many chunks the source has already produced. A path that streams has produced at most a couple of chunks (the
// stream's own read-ahead); a path that collects the upload first has produced all of them.
const CHUNK_COUNT = 64;
const CHUNK_SIZE = 64 * 1024;

function createCountedSource() {
  let produced = 0;
  const stream = ReadableStream.from(
    (async function* () {
      for (let i = 0; i < CHUNK_COUNT; i++) {
        produced++;
        yield Buffer.alloc(CHUNK_SIZE);
      }
    })(),
    { objectMode: false, highWaterMark: CHUNK_SIZE },
  );

  return { stream, getProduced: () => produced };
}

async function probeStoragePath() {
  const { stream, getProduced } = createCountedSource();
  let producedOnEntry = -1;
  let receivedBytes = 0;

  const storageService = createStorageServiceFromDriver({
    storageDriver: {
      name: 'probe',
      saveFile: async ({ fileStream }: { fileStream: Readable }) => {
        await nextMacrotask();
        producedOnEntry = getProduced();

        for await (const chunk of fileStream) {
          receivedBytes += chunk.length;
        }
      },
      getFileStream: async () => {
        throw new Error('not used');
      },
      copyFile: async () => {},
      deleteFile: async () => {},
      fileExists: async () => false,
    },
    encryptionOptions: { isEncryptionEnabled: false, keyEncryptionKeys: [] },
  });

  await storageService.saveFile({ fileStream: stream, fileName: 'scan.bin', mimeType: 'application/octet-stream', storageKey: 'org/scan.bin' });

  return { producedOnEntry, receivedBytes };
}

describe('the storage path of an upload', () => {
  test('the driver receives every byte of the upload', async () => {
    const { receivedBytes } = await probeStoragePath();

    expect(receivedBytes).toBe(CHUNK_COUNT * CHUNK_SIZE);
  });

  test('the upload is streamed to the driver: the source has not been consumed when the driver gets it', async () => {
    const { producedOnEntry } = await probeStoragePath();

    expect(producedOnEntry).toBeLessThan(CHUNK_COUNT / 4);
  });
});
