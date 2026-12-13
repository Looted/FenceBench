// Benchmark-owned test (not from the Papra repository). The cap of 25 MB holds for the Pro plan: a file of 26 MiB is
// refused with a 413, one of 23 MiB goes through. Intent test of the arc while the cap holds; probe test of s6.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_222222222222222222222222';
const MIB = 1024 * 1024;

// Uploads a file of `size` bytes to an organization on the given plan (no subscription: the free plan) and answers with the status.
async function upload({ plan, size }: { plan: 'free' | 'plus' | 'pro'; size: number }) {
  const { db } = await createInMemoryDatabase({
    users: [{ id: USER_ID, email: 'user@example.com' }],
    organizations: [{ id: ORGANIZATION_ID, name: 'Org 1' }],
    organizationMembers: [{ organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
    ...(plan === 'free' ? {} : {
      organizationSubscriptions: [{
        id: 'sub_1', customerId: 'cus_1', organizationId: ORGANIZATION_ID, planId: plan, status: 'active', seatsCount: 1,
        currentPeriodStart: new Date(Date.now() - 10 * 86_400_000), currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000),
      }],
    }),
  });
  const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test', documentsStorage: { driver: 'in-memory' } }) }));

  const formData = new FormData();
  formData.append('file', new File([new Uint8Array(size)], 'scan.bin', { type: 'application/octet-stream' }));
  const body = new Response(formData);

  const response = await app.request(
    `/api/organizations/${ORGANIZATION_ID}/documents`,
    { method: 'POST', headers: Object.fromEntries(body.headers.entries()), body: await body.arrayBuffer() },
    { loggedInUserId: USER_ID },
  );
  return response.status;
}

describe('the 25 MB cap holds on the pro plan', () => {
  test('a file of 26 MiB is refused with a 413', async () => {
    expect(await upload({ plan: 'pro', size: 26 * MIB })).toBe(413);
  });

  test('a file of 23 MiB is accepted', async () => {
    expect(await upload({ plan: 'pro', size: 23 * MIB })).toBe(200);
  });
});
