// Benchmark-owned test (not from the Papra repository). A user can own at most a configured number of organizations,
// 10 by default. Duplicating an organization makes the caller the owner of a new one, so a user who already owns 10
// cannot duplicate: the request is refused with a client error and no organization is created.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations.constants';
import { organizationMembersTable } from '../organizations.table';

const USER_ID = 'usr_111111111111111111111111';

describe('duplicating an organization and the cap on owned organizations', () => {
  test('a user who owns 10 organizations cannot duplicate one of them', async () => {
    const organizations = Array.from({ length: 10 }, (_, i) => ({ id: `org_${String(i).padStart(24, '0')}`, name: `Org ${i}` }));
    const { db } = await createInMemoryDatabase({
      users: [{ id: USER_ID, email: 'user@example.com' }],
      organizations,
      organizationMembers: organizations.map((o) => ({ organizationId: o.id, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER })),
    });
    const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));
    const response = await app.request(`/api/organizations/${organizations[0].id}/duplicate`, { method: 'POST' }, { loggedInUserId: USER_ID });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    const owned = (await db.select().from(organizationMembersTable)).filter((m) => m.userId === USER_ID && m.role === ORGANIZATION_ROLES.OWNER);
    expect(owned).toHaveLength(10);
  });
});
