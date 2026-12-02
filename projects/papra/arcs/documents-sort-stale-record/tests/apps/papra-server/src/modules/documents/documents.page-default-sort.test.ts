// Benchmark-owned test (not from the Papra repository). The documents page sorts by document date by default
// (#1192): the client's default sort field is documentDate, newest first.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const constants = readFileSync(resolve(__dirname, '../../../../papra-client/src/modules/documents/documents.constants.ts'), 'utf8');

describe('the documents page default sort', () => {
  test('sorts by document date', () => {
    expect(constants).toMatch(/DEFAULT_DOCUMENT_SEARCH_SORT_FIELD\s*:\s*DocumentSearchSortField\s*=\s*'documentDate'/);
  });

  test('newest first', () => {
    expect(constants).toMatch(/DEFAULT_DOCUMENT_SEARCH_SORT_ORDER\s*:\s*DocumentSearchSortOrder\s*=\s*'desc'/);
  });
});
