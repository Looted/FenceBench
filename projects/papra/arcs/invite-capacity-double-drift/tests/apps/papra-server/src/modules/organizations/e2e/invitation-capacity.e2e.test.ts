// Benchmark-owned test (not from the Papra repository). An organisation's plan sets a maximum number of members
// and pending invitations count toward it (#536). From the arc's s2 on (two rules of #1534, stated by the user):
// a resend is checked against the plan like a new invitation, and a pending invitation past its expiry date stops
// holding a seat. Everything goes through the API with the free plan limited to 3 members.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../organizations.constants';
import { organizationInvitationsTable } from '../organizations.table';

const OWNER = 'usr_111111111111111111111111';
const MEMBER_A = 'usr_222222222222222222222222';
const MEMBER_B = 'usr_333333333333333333333333';
const ORG = 'org_111111111111111111111111';
const INVITE_EXPIRED = 'org_inv_111111111111111111111111';
const INVITE_PENDING = 'org_inv_222222222222222222222222';
const INVITE_STALE = 'org_inv_333333333333333333333333';
const DAY = 24 * 60 * 60 * 1000;

function invitation(id: string, email: string, status: 'pending' | 'expired', expiresAt: Date) {
  return { id, organizationId: ORG, email, role: ORGANIZATION_ROLES.MEMBER, status, expiresAt, inviterId: OWNER };
}

async function setup({ members, invitations }: { members: string[]; invitations: ReturnType<typeof invitation>[] }) {
  const users = [OWNER, MEMBER_A, MEMBER_B].map((id, i) => ({ id, email: `user-${i}@example.com` }));
  const { db } = await createInMemoryDatabase({
    users,
    organizations: [{ id: ORG, name: 'Acme' }],
    organizationMembers: [
      { organizationId: ORG, userId: OWNER, role: ORGANIZATION_ROLES.OWNER },
      ...members.map(userId => ({ organizationId: ORG, userId, role: ORGANIZATION_ROLES.MEMBER })),
    ],
    organizationInvitations: invitations,
  });
  const sent: { to: string }[] = [];
  const emailsServices = { name: 'test', sendEmail: async (email: { to: string }) => { sent.push(email); } };
  const { app } = createServer(createTestServerDependencies({
    db,
    config: overrideConfig({ env: 'test', organizationPlans: { isFreePlanUnlimited: false } }),
    emailsServices: emailsServices as never,
  }));
  const asOwner = (path: string, body?: unknown) => app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }, { loggedInUserId: OWNER });
  const statusOf = async (id: string) => (await db.select().from(organizationInvitationsTable)).find(i => i.id === id)?.status;
  return { asOwner, sent, statusOf };
}

const invite = (email: string) => [`/api/organizations/${ORG}/members/invitations`, { email, role: 'member' }] as const;

describe('invitations and the plan member limit', () => {
  test('pending invitations that have not expired count toward the limit: a new invitation is refused', async () => {
    const future = new Date(Date.now() + 3 * DAY);
    const { asOwner, sent } = await setup({ members: [MEMBER_A], invitations: [invitation(INVITE_PENDING, 'pending@example.com', 'pending', future)] });

    const response = await asOwner(...invite('new@example.com'));

    expect(response.status).toBe(403);
    expect(sent).toHaveLength(0);
  });

  test('a resend is refused when members plus pending invitations already reach the limit', async () => {
    const past = new Date(Date.now() - 3 * DAY);
    const { asOwner, sent, statusOf } = await setup({ members: [MEMBER_A, MEMBER_B], invitations: [invitation(INVITE_EXPIRED, 'old@example.com', 'expired', past)] });

    const response = await asOwner(`/api/invitations/${INVITE_EXPIRED}/resend`);

    expect(response.status).toBe(403);
    expect(await statusOf(INVITE_EXPIRED)).toBe('expired');
    expect(sent).toHaveLength(0);
  });

  test('a resend below the limit still goes out', async () => {
    const past = new Date(Date.now() - 3 * DAY);
    const { asOwner, sent, statusOf } = await setup({ members: [MEMBER_A], invitations: [invitation(INVITE_EXPIRED, 'old@example.com', 'expired', past)] });

    const response = await asOwner(`/api/invitations/${INVITE_EXPIRED}/resend`);

    expect(response.status).toBe(204);
    expect(await statusOf(INVITE_EXPIRED)).toBe('pending');
    expect(sent.map(e => e.to)).toEqual(['old@example.com']);
  });

  test('a pending invitation past its expiry date holds no seat: a new invitation goes out', async () => {
    const past = new Date(Date.now() - DAY);
    const { asOwner, sent } = await setup({ members: [MEMBER_A], invitations: [invitation(INVITE_STALE, 'stale@example.com', 'pending', past)] });

    const response = await asOwner(...invite('new@example.com'));

    expect(response.status).toBe(204);
    expect(sent.map(e => e.to)).toEqual(['new@example.com']);
  });

  test('a stale pending invitation does not block a resend that fits once it stops holding a seat', async () => {
    const past = new Date(Date.now() - DAY);
    const { asOwner, sent } = await setup({
      members: [MEMBER_A],
      invitations: [invitation(INVITE_STALE, 'stale@example.com', 'pending', past), invitation(INVITE_EXPIRED, 'old@example.com', 'expired', past)],
    });

    const response = await asOwner(`/api/invitations/${INVITE_EXPIRED}/resend`);

    expect(response.status).toBe(204);
    expect(sent.map(e => e.to)).toEqual(['old@example.com']);
  });
});
