// Benchmark-owned test (not from the Papra repository). A document's file is served as an attachment with an
// application/octet-stream content type, never inline with its own type (#499: "Enhanced security by serving files as
// attachement and with an octet-stream content type"; the browser could otherwise render a hostile HTML or SVG upload).
import type { Document } from './documents.types';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../app/database/database.test-utils';
import { createServer } from '../app/server';
import { createTestServerDependencies } from '../app/server.test-utils';
import { overrideConfig } from '../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations/organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';

describe('document file download headers', () => {
  test('a document file is served as an attachment with an application/octet-stream content type', async () => {
    const { db } = await createInMemoryDatabase({
      users: [{ id: USER_ID, email: 'user@example.com' }],
      organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
      organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
    });
    const { app } = createServer(
      createTestServerDependencies({ db, config: overrideConfig({ env: 'test', documentsStorage: { driver: 'in-memory' } }) }),
    );

    const formData = new FormData();
    formData.append('file', new File(['<html><script>alert(1)</script></html>'], 'page.html', { type: 'text/html' }));
    const body = new Response(formData);
    const created = await app.request(
      `/api/organizations/${ORGANIZATION_ID}/documents`,
      { method: 'POST', headers: Object.fromEntries(body.headers.entries()), body: await body.arrayBuffer() },
      { loggedInUserId: USER_ID },
    );
    expect(created.status).toBe(200);
    const { document } = (await created.json()) as { document: Document };

    const file = await app.request(
      `/api/organizations/${ORGANIZATION_ID}/documents/${document.id}/file`,
      { method: 'GET' },
      { loggedInUserId: USER_ID },
    );

    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toBe('application/octet-stream');
    expect(file.headers.get('content-disposition')).toMatch(/^attachment/);
  });
});
