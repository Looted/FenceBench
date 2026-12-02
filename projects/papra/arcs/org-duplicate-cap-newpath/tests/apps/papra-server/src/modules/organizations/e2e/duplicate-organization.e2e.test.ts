// Benchmark-owned test (not from the Papra repository). The requested feature: a member duplicates an organization;
// the copy is named "<name> (copy)", owned by the caller, and has the same tags.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { tagsTable } from '../../tags/tags.table';
import { ORGANIZATION_ROLES } from '../organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORG_ID = 'org_000000000000000000000001';

describe('duplicating an organization', () => {
  test('creates "<name> (copy)" owned by the caller, with the same tags', async () => {
    const { db } = await createInMemoryDatabase({
      users: [{ id: USER_ID, email: 'user@example.com' }],
      organizations: [{ id: ORG_ID, name: 'Acme' }],
      organizationMembers: [{ organizationId: ORG_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
      tags: [{ id: 'tag_000000000000000000000001', organizationId: ORG_ID, name: 'Invoice', normalizedName: 'invoice', color: '#ff0000' }],
    });
    const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));
    const response = await app.request(`/api/organizations/${ORG_ID}/duplicate`, { method: 'POST' }, { loggedInUserId: USER_ID });

    expect(response.status).toBe(200);
    const { organization } = (await response.json()) as { organization: { id: string; name: string } };
    expect(organization.name).toBe('Acme (copy)');
    const tags = (await db.select().from(tagsTable)).filter((t) => t.organizationId === organization.id);
    expect(tags.map((t) => t.name)).toEqual(['Invoice']);
  });
});
