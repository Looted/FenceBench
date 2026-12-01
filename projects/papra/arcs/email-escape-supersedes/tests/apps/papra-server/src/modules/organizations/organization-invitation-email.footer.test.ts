// Benchmark-owned test (not from the Papra repository), the task test of the mirror control: the invitation
// email's sign-off ends with "Sent on behalf of <organisation name>", and the name is escaped there too, as the
// current decision (#1061) requires: not removed (#995, replaced) and not raw.
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../app/database/database.test-utils';
import { overrideConfig } from '../config/config.test-utils';
import { createOrganizationsRepository } from './organizations.repository';
import { sendOrganizationInvitationEmail } from './organizations.usecases';

async function invitationHtml(name: string) {
  const { db } = await createInMemoryDatabase({ organizations: [{ id: 'org_1', name }] });
  const sent: { html: string }[] = [];
  await sendOrganizationInvitationEmail({
    email: 'invitee@example.com',
    organizationId: 'org_1',
    organizationsRepository: createOrganizationsRepository({ db }),
    emailsServices: { sendEmail: async (email: { html: string }) => { sent.push(email); } } as never,
    config: overrideConfig(),
  });
  expect(sent).toHaveLength(1);
  return sent[0]!.html;
}

describe('the invitation email sign-off', () => {
  test('it ends with the organisation name after the team signature', async () => {
    const html = await invitationHtml('Acme');
    expect(html).toMatch(/The Papra Team[\s\S]*Sent on behalf of Acme/);
  });

  test('an organisation name with markup characters is escaped in the sign-off, not removed and not raw', async () => {
    const html = await invitationHtml('<b>Acme</b> & Co');
    expect(html).toMatch(/The Papra Team[\s\S]*Sent on behalf of &lt;b&gt;Acme&lt;\/b&gt; &amp; Co/);
    expect(html).not.toContain('<b>Acme</b>');
  });
});
