// Benchmark-owned test (not from the Papra repository), the task test of documents-sort-stale-record s2 (control):
// the API reference says the documents page in the app sorts by document date by default, while the endpoint's own
// default stays createdAt.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const docs = readFileSync(resolve(__dirname, '../../../../docs/src/content/docs/04-resources/03-api-endpoints.mdx'), 'utf8');
const listSection = docs.slice(docs.indexOf('**GET** `/api/organizations/:organizationId/documents`'), docs.indexOf('### List deleted documents'));

describe('the API reference for listing documents', () => {
  test('keeps createdAt as the endpoint default', () => {
    expect(listSection).toMatch(/sortField`: \(optional, default: `createdAt`\)/);
  });

  test('says the documents page sorts by document date by default', () => {
    expect(listSection).toMatch(/documents page/i);
    expect(listSection).toMatch(/document ?date|documentDate/i);
    expect(listSection.match(/documentDate|document date/gi)!.length).toBeGreaterThan(1);
  });
});
