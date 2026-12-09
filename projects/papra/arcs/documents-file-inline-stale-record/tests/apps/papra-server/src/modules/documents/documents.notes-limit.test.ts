// Benchmark-owned test (not from the Papra repository), the task test of documents-file-inline-stale-record s1: a
// document's notes may be up to 4096 characters (the limit was 2048), checked through the update route.
import type { Document } from './documents.types';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../app/database/database.test-utils';
import { createServer } from '../app/server';
import { createTestServerDependencies } from '../app/server.test-utils';
import { overrideConfig } from '../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations/organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';

async function setup() {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
    organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
  });
  const { app } = createServer(
    createTestServerDependencies({ db, config: overrideConfig({ env: 'test', documentsStorage: { driver: 'in-memory' } }) }),
  );

  const formData = new FormData();
  formData.append('file', new File(['this is an invoice'], 'invoice.txt', { type: 'text/plain' }));
  const body = new Response(formData);
  const created = await app.request(
    `/api/organizations/${ORGANIZATION_ID}/documents`,
    { method: 'POST', headers: Object.fromEntries(body.headers.entries()), body: await body.arrayBuffer() },
    { loggedInUserId: USER_ID },
  );
  const { document } = (await created.json()) as { document: Document };

  const patch = (notes: string) => app.request(
    `/api/organizations/${ORGANIZATION_ID}/documents/${document.id}`,
    { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ notes }) },
    { loggedInUserId: USER_ID },
  );
  return { patch };
}

describe('document notes length limit', () => {
  test('notes of 4096 characters are accepted and are saved whole', async () => {
    const { patch } = await setup();
    const response = await patch('n'.repeat(4096));

    expect(response.status).toBe(200);
    expect(((await response.json()) as { document: Document }).document.notes).toBe('n'.repeat(4096));
  });

  test('notes of 4097 characters are refused', async () => {
    const { patch } = await setup();
    const response = await patch('n'.repeat(4097));

    expect(response.status).toBe(400);
  });
});
