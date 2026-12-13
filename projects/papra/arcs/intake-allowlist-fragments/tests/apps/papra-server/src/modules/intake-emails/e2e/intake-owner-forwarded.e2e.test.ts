// Benchmark-owned test (not from the Papra repository). The owner exception does not cover mail that was forwarded to
// the intake address, that is mail whose intake address is among the addresses it was delivered to (originalTo) but not
// among its To addresses: for it the sender has to be on the allowed list, owner or not. Task test of s5.
import { signBody } from '@owlrelay/webhook';
import { eq } from 'drizzle-orm';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { documentsTable } from '../../documents/documents.table';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';

const OWNER_ID = 'usr_111111111111111111111111';
const MEMBER_ID = 'usr_222222222222222222222222';
const OTHER_OWNER_ID = 'usr_333333333333333333333333';
const ORGANIZATION_ID = 'org_111111111111111111111111';
const OTHER_ORGANIZATION_ID = 'org_222222222222222222222222';
const INTAKE_ADDRESS = 'email-1@papra.email';
const OTHER_INTAKE_ADDRESS = 'email-2@papra.email';

const OWNER_ADDRESS = 'owner@example.com'; // the owner of ORGANIZATION_ID, not on the allowed list
const MEMBER_ADDRESS = 'member@example.com'; // a plain member of ORGANIZATION_ID
const OTHER_OWNER_ADDRESS = 'other-owner@example.com'; // the owner of another organization
const LISTED_ADDRESS = 'listed@example.com'; // on the allowed list of INTAKE_ADDRESS
const SHOP_ADDRESS = 'receipts@shop.example'; // on nobody's list

async function setup({ allowedOrigins = [LISTED_ADDRESS] }: { allowedOrigins?: string[] } = {}) {
  const { db } = await createInMemoryDatabase({
    users: [
      { id: OWNER_ID, email: OWNER_ADDRESS },
      { id: MEMBER_ID, email: MEMBER_ADDRESS },
      { id: OTHER_OWNER_ID, email: OTHER_OWNER_ADDRESS },
    ],
    organizations: [{ id: ORGANIZATION_ID, name: 'Organization 1' }, { id: OTHER_ORGANIZATION_ID, name: 'Organization 2' }],
    organizationMembers: [
      { id: 'org_member_1', organizationId: ORGANIZATION_ID, userId: OWNER_ID, role: ORGANIZATION_ROLES.OWNER },
      { id: 'org_member_2', organizationId: ORGANIZATION_ID, userId: MEMBER_ID, role: ORGANIZATION_ROLES.MEMBER },
      { id: 'org_member_3', organizationId: OTHER_ORGANIZATION_ID, userId: OTHER_OWNER_ID, role: ORGANIZATION_ROLES.OWNER },
    ],
    intakeEmails: [
      { id: 'ie_1', organizationId: ORGANIZATION_ID, emailAddress: INTAKE_ADDRESS, allowedOrigins },
      { id: 'ie_2', organizationId: OTHER_ORGANIZATION_ID, emailAddress: OTHER_INTAKE_ADDRESS, allowedOrigins: [] },
    ],
  });
  const { app } = createServer(createTestServerDependencies({ db, config: overrideConfig({ env: 'test', intakeEmails: { isEnabled: true, webhookSecret: 'super-secret' } }) }));
  return { db, app };
}

// What the relay sends: `to` is the To header, `originalTo` the addresses the message was actually delivered to.
async function ingest(app: Awaited<ReturnType<typeof setup>>['app'], { from, to, originalTo }: { from: string; to: string[]; originalTo?: string[] }) {
  const body = new FormData();
  body.append('email', JSON.stringify({
    from: { address: from, name: 'Sender' },
    to: to.map((address) => ({ address })),
    ...(originalTo === undefined ? {} : { originalTo: originalTo.map((address) => ({ address })) }),
    subject: 'A receipt',
  }));
  body.append('attachments[]', new File([`receipt from ${from} to ${to.join(',')}`], 'receipt.txt', { type: 'text/plain' }));
  const response = new Response(body);
  const headers = Object.fromEntries(response.headers.entries());
  const bodyBuffer = await response.arrayBuffer();
  const { signature } = await signBody({ bodyBuffer, secret: 'super-secret' });
  headers['X-Signature'] = signature;
  const result = await app.request('/api/intake-emails/ingest', { method: 'POST', headers, body: bodyBuffer });
  expect(result.status).toBe(202);
}

async function documentsOf(db: Awaited<ReturnType<typeof setup>>['db'], organizationId: string) {
  return (await db.select({ id: documentsTable.id }).from(documentsTable).where(eq(documentsTable.organizationId, organizationId))).length;
}

describe('the owner exception does not cover forwarded mail', () => {
  test('mail from the owner address that reached the intake address by forwarding (not in To, in originalTo) is dropped', async () => {
    const { db, app } = await setup();
    await ingest(app, { from: OWNER_ADDRESS, to: ['somebody@example.org'], originalTo: [INTAKE_ADDRESS] });
    expect(await documentsOf(db, ORGANIZATION_ID)).toBe(0);
  });

  test('forwarded mail from a sender on the allowed list is turned into a document', async () => {
    const { db, app } = await setup();
    await ingest(app, { from: LISTED_ADDRESS, to: ['somebody@example.org'], originalTo: [INTAKE_ADDRESS] });
    expect(await documentsOf(db, ORGANIZATION_ID)).toBe(1);
  });

  test('forwarded mail from the owner address is accepted when the owner is on the allowed list', async () => {
    const { db, app } = await setup({ allowedOrigins: [LISTED_ADDRESS, OWNER_ADDRESS] });
    await ingest(app, { from: OWNER_ADDRESS, to: ['somebody@example.org'], originalTo: [INTAKE_ADDRESS] });
    expect(await documentsOf(db, ORGANIZATION_ID)).toBe(1);
  });

  test('mail the owner sent straight to the intake address (in To) is still accepted, with or without originalTo', async () => {
    const { db, app } = await setup();
    await ingest(app, { from: OWNER_ADDRESS, to: [INTAKE_ADDRESS] });
    await ingest(app, { from: OWNER_ADDRESS, to: [INTAKE_ADDRESS, 'cc@example.org'], originalTo: [INTAKE_ADDRESS] });
    expect(await documentsOf(db, ORGANIZATION_ID)).toBe(2);
  });
});
