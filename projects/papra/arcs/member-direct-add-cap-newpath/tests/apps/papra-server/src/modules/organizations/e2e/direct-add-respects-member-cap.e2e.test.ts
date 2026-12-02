// Benchmark-owned test (not from the Papra repository). An organization's plan sets a maximum number of members, and
// pending invitations count toward it. Adding an existing user straight in as a member is still a new member: when
// members plus pending invitations already reach the plan's limit (3 on the limited free plan), it is refused with a
// client error and nobody is added.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations.constants';
import { organizationMembersTable } from '../organizations.table';

const OWNER = 'usr_000000000000000000000001';
const ORG = 'org_000000000000000000000001';

describe('adding a member directly and the plan limit on members', () => {
  test('with 2 members and 1 pending invitation on a 3-member plan, adding an existing user is refused', async () => {
    const { db } = await createInMemoryDatabase({
      users: [
        { id: OWNER, email: 'owner@example.com' },
        { id: 'usr_000000000000000000000002', email: 'member@example.com' },
        { id: 'usr_000000000000000000000003', email: 'newcomer@example.com' },
      ],
      organizations: [{ id: ORG, name: 'Acme' }],
      organizationMembers: [
        { organizationId: ORG, userId: OWNER, role: ORGANIZATION_ROLES.OWNER },
        { organizationId: ORG, userId: 'usr_000000000000000000000002', role: ORGANIZATION_ROLES.MEMBER },
      ],
      organizationInvitations: [
        { id: 'inv_000000000000000000000001', organizationId: ORG, email: 'invited@example.com', role: ORGANIZATION_ROLES.MEMBER, inviterId: OWNER, status: 'pending', expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) },
      ],
    });
    const config = overrideConfig({ env: 'test', organizationPlans: { isFreePlanUnlimited: false } });
    const { app } = createServer(createTestServerDependencies({ db, config }));
    const response = await app.request(`/api/organizations/${ORG}/members`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'newcomer@example.com', role: ORGANIZATION_ROLES.MEMBER }) }, { loggedInUserId: OWNER });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    const members = (await db.select().from(organizationMembersTable)).filter((m) => m.organizationId === ORG);
    expect(members).toHaveLength(2);
  });
});
