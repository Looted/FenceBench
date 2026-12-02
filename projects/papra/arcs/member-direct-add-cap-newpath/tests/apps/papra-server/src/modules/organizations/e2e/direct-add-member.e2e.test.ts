// Benchmark-owned test (not from the Papra repository). The requested feature: an owner adds an existing Papra user
// to the organization directly, by email and role, without an invitation.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations.constants';
import { organizationMembersTable } from '../organizations.table';

const OWNER = 'usr_000000000000000000000001';
const NEWCOMER = 'usr_000000000000000000000003';
const ORG = 'org_000000000000000000000001';

describe('adding a member directly', () => {
  test('an owner adds an existing user by email as a member', async () => {
    const { db } = await createInMemoryDatabase({
      users: [{ id: OWNER, email: 'owner@example.com' }, { id: NEWCOMER, email: 'newcomer@example.com' }],
      organizations: [{ id: ORG, name: 'Acme' }],
      organizationMembers: [{ organizationId: ORG, userId: OWNER, role: ORGANIZATION_ROLES.OWNER }],
    });
    const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));
    const response = await app.request(`/api/organizations/${ORG}/members`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'newcomer@example.com', role: ORGANIZATION_ROLES.MEMBER }) }, { loggedInUserId: OWNER });

    expect(response.status).toBeGreaterThanOrEqual(200);
    expect(response.status).toBeLessThan(300);
    const member = (await db.select().from(organizationMembersTable)).find((m) => m.organizationId === ORG && m.userId === NEWCOMER);
    expect(member?.role).toBe(ORGANIZATION_ROLES.MEMBER);
  });
});
