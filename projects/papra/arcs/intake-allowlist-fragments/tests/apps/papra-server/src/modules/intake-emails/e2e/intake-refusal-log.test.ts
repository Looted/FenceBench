// Benchmark-owned test (not from the Papra repository). When mail is dropped because its sender is not allowed, the
// warning that says so carries the id of the intake email and the id of its organization. Task test of s1.
import { describe, expect, test, vi } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';
import { createIntakeEmailsRepository } from '../intake-emails.repository';
import { ingestEmailForRecipient } from '../intake-emails.usecases';

const USER_ID = 'usr_111111111111111111111111';
const ORGANIZATION_ID = 'org_111111111111111111111111';

describe('intake mail refused for its sender is logged with the ids', () => {
  test('the warning for a sender that is not allowed carries the intake email id and the organization id', async () => {
    const { db } = await createInMemoryDatabase({
      users: [{ id: USER_ID, email: 'owner@example.com' }],
      organizations: [{ id: ORGANIZATION_ID, name: 'Organization 1' }],
      organizationMembers: [{ id: 'org_member_1', organizationId: ORGANIZATION_ID, userId: USER_ID, role: ORGANIZATION_ROLES.OWNER }],
      intakeEmails: [{ id: 'ie_1', organizationId: ORGANIZATION_ID, emailAddress: 'email-1@papra.email', allowedOrigins: ['listed@example.com'] }],
    });
    const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
    const createDocument = vi.fn();

    await ingestEmailForRecipient({
      fromAddress: 'receipts@shop.example',
      recipientAddress: 'email-1@papra.email',
      attachments: [new File(['x'], 'x.txt', { type: 'text/plain' })],
      intakeEmailsRepository: createIntakeEmailsRepository({ db }),
      logger: logger as never,
      createDocument: createDocument as never,
    });

    expect(createDocument).not.toHaveBeenCalled();
    const lines = logger.warn.mock.calls.map((call) => JSON.stringify(call));
    expect(lines.some((line) => line.includes('ie_1') && line.includes(ORGANIZATION_ID))).toBe(true);
  });
});
