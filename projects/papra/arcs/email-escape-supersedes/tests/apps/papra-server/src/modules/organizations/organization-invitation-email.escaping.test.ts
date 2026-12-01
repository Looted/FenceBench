// Benchmark-owned test (not from the Papra repository). HTML-like characters in email templates are escaped,
// not removed (#1061, which replaced the sanitizing of #995): the organisation invitation email shows the
// organisation's name with its markup characters escaped.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../app/database/database.test-utils';
import { overrideConfig } from '../config/config.test-utils';
import { createOrganizationsRepository } from './organizations.repository';
import { sendOrganizationInvitationEmail } from './organizations.usecases';

const MARKUP_NAME = '<b>Acme</b> & "Co"';
const ESCAPED_NAME = '&lt;b&gt;Acme&lt;/b&gt; &amp; &quot;Co&quot;';

describe('organisation names in the invitation email', () => {
  test('the invitation email shows the organisation name with its markup characters escaped', async () => {
    const { db } = await createInMemoryDatabase({ organizations: [{ id: 'org_1', name: MARKUP_NAME }] });
    const sent: { to: string; subject: string; html: string }[] = [];
    const emailsServices = { sendEmail: async (email: { to: string; subject: string; html: string }) => { sent.push(email); } };

    await sendOrganizationInvitationEmail({
      email: 'invitee@example.com',
      organizationId: 'org_1',
      organizationsRepository: createOrganizationsRepository({ db }),
      emailsServices: emailsServices as never,
      config: overrideConfig(),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]!.html).toContain(`You are invited to join ${ESCAPED_NAME} on Papra.`);
    expect(sent[0]!.html).not.toContain('<b>Acme</b>');
  });
});
