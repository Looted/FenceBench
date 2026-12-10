// Benchmark-owned test (not from the Papra repository). A tag's description may be 1,000 characters long, when
// the tag is created and when it is updated, through the API a user calls.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';

async function setup() {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
    organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
  });
  const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));
  const create = (body: Record<string, unknown>) => app.request(
    `/api/organizations/${ORGANIZATION_ID}/tags`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ color: '#000000', ...body }) },
    { loggedInUserId: USER_ID },
  );
  const update = (tagId: string, body: Record<string, unknown>) => app.request(
    `/api/organizations/${ORGANIZATION_ID}/tags/${tagId}`,
    { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
    { loggedInUserId: USER_ID },
  );
  return { create, update };
}

describe('tag description length', () => {
  test('a tag can be created with a description of 1,000 characters', async () => {
    const { create } = await setup();
    const response = await create({ name: 'Invoices', description: 'd'.repeat(1000) });
    expect(response.status).toBe(200);
    const { tag } = (await response.json()) as { tag: { description: string } };
    expect(tag.description).toHaveLength(1000);
  });

  test('a tag description can be updated to 1,000 characters', async () => {
    const { create, update } = await setup();
    const { tag } = (await (await create({ name: 'Receipts' })).json()) as { tag: { id: string } };
    expect((await update(tag.id, { description: 'e'.repeat(1000) })).status).toBe(200);
  });
});
