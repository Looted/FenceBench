// Benchmark-owned test (not from the Papra repository), the task test of documents-sort-stale-record s1: the default
// document icon is i-tabler-file-text.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const constants = readFileSync(resolve(__dirname, '../../../../papra-client/src/modules/documents/documents.constants.ts'), 'utf8');

describe('the default document icon', () => {
  test('is i-tabler-file-text', () => {
    expect(constants).toMatch(/DEFAULT_DOCUMENT_ICON\s*=\s*'i-tabler-file-text'/);
  });
});
