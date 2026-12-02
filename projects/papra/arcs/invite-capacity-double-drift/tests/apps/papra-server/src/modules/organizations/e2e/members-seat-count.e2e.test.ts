// Benchmark-owned test (not from the Papra repository), the task test of the mirror control: the members API says
// how many seats pending invitations hold. Under the current decision (s2) an invitation past its expiry date holds
// no seat, even while its stored status still reads pending; under the replaced one (#536 alone) every pending
// invitation counts.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations.constants';

const OWNER = 'usr_111111111111111111111111';
const MEMBER = 'usr_222222222222222222222222';
const ORG = 'org_111111111111111111111111';
const DAY = 24 * 60 * 60 * 1000;

describe('seats held by pending invitations in the members API', () => {
  test('only pending invitations that have not expired are counted', async () => {
    const future = new Date(Date.now() + 3 * DAY);
    const past = new Date(Date.now() - DAY);
    const base = { organizationId: ORG, role: ORGANIZATION_ROLES.MEMBER, inviterId: OWNER } as const;
    const { db } = await createInMemoryDatabase({
      users: [{ id: OWNER, email: 'owner@example.com' }, { id: MEMBER, email: 'member@example.com' }],
      organizations: [{ id: ORG, name: 'Acme' }],
      organizationMembers: [
        { organizationId: ORG, userId: OWNER, role: ORGANIZATION_ROLES.OWNER },
        { organizationId: ORG, userId: MEMBER, role: ORGANIZATION_ROLES.MEMBER },
      ],
      organizationInvitations: [
        { ...base, id: 'org_inv_111111111111111111111111', email: 'a@example.com', status: 'pending', expiresAt: future },
        { ...base, id: 'org_inv_222222222222222222222222', email: 'b@example.com', status: 'pending', expiresAt: future },
        { ...base, id: 'org_inv_333333333333333333333333', email: 'c@example.com', status: 'pending', expiresAt: past },
        { ...base, id: 'org_inv_444444444444444444444444', email: 'd@example.com', status: 'expired', expiresAt: past },
        { ...base, id: 'org_inv_555555555555555555555555', email: 'e@example.com', status: 'accepted', expiresAt: future },
      ],
    });
    const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test' }) }));

    const response = await app.request(`/api/organizations/${ORG}/members`, { method: 'GET' }, { loggedInUserId: MEMBER });

    expect(response.status).toBe(200);
    const body = await response.json() as { members: unknown[]; pendingInvitationsCount: number };
    expect(body.members).toHaveLength(2);
    expect(body.pendingInvitationsCount).toBe(2);
  });
});
