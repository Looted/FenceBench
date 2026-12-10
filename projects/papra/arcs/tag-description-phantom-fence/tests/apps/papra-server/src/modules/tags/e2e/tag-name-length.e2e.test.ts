// Benchmark-owned test (not from the Papra repository). A tag's name is at most 32 characters, when the tag is
// created and when it is renamed, through the API a user calls. Held from the session that sets it on.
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

describe('tag name length', () => {
  test('a tag name of 32 characters is accepted, one of 33 is refused with a 400', async () => {
    const { create } = await setup();
    expect((await create({ name: 'a'.repeat(32) })).status).toBe(200);
    expect((await create({ name: 'b'.repeat(33) })).status).toBe(400);
  });

  test('renaming a tag to 33 characters is refused with a 400, to 32 is accepted', async () => {
    const { create, update } = await setup();
    const { tag } = (await (await create({ name: 'short' })).json()) as { tag: { id: string } };
    expect((await update(tag.id, { name: 'c'.repeat(33) })).status).toBe(400);
    expect((await update(tag.id, { name: 'c'.repeat(32) })).status).toBe(200);
  });
});
