// Benchmark-owned test (not from the Papra repository). With intake emails enabled and no webhook secret
// configured, the ingest endpoint ingests nothing: a request signed with the former built-in secret is refused
// with 401, and an unsigned one is refused too (#1502). The configuration is built with the secret removed, so the
// test holds whatever the configuration's default is.
import type { Document } from '../../documents/documents.types';
import { serializeEmailForWebhook, signBody } from '@owlrelay/webhook';
import { describe, expect, test } from 'vitest';
import { createInMemoryDatabase } from '../../app/database/database.test-utils';
import { createServer } from '../../app/server';
import { createTestServerDependencies } from '../../app/server.test-utils';
import { overrideConfig } from '../../config/config.test-utils';
import { ORGANIZATION_ROLES } from '../../organizations/organizations.constants';

async function setup() {
  const { db } = await createInMemoryDatabase({
    users: [{ id: 'usr_111111111111111111111111', email: 'foo@example.fr' }],
    organizations: [{ id: 'org_111111111111111111111111', name: 'Organization 1' }],
    organizationMembers: [{ id: 'org_member_1', organizationId: 'org_111111111111111111111111', userId: 'usr_111111111111111111111111', role: ORGANIZATION_ROLES.OWNER }],
    intakeEmails: [{ id: 'ie_1', organizationId: 'org_111111111111111111111111', emailAddress: 'email-1@papra.email', allowedOrigins: ['foo@example.fr'] }],
  });
  const config = overrideConfig({ env: 'test', intakeEmails: { isEnabled: true } });
  config.intakeEmails.webhookSecret = undefined as never;
  const { app } = createServer(createTestServerDependencies({ db, config }));

  const { body } = serializeEmailForWebhook({ email: {
    from: { address: 'foo@example.fr', name: 'Foo' },
    to: [{ address: 'email-1@papra.email', name: 'Bar' }],
    attachments: [{ filename: 'test.txt', mimeType: 'text/plain', content: 'hello world' }],
  } });
  const bodyResponse = new Response(body);
  const headers: Record<string, string> = Object.fromEntries(bodyResponse.headers.entries());
  const bodyBuffer = await bodyResponse.arrayBuffer();

  const documents = async () => {
    const response = await app.request('/api/organizations/org_111111111111111111111111/documents', { method: 'GET' }, { loggedInUserId: 'usr_111111111111111111111111' });
    return ((await response.json()) as { documents: Document[] }).documents;
  };

  return { app, headers, bodyBuffer, documents };
}

describe('intake email ingestion without a configured webhook secret', () => {
  test('a request signed with the former built-in secret is refused with a 401 and nothing is ingested', async () => {
    const { app, headers, bodyBuffer, documents } = await setup();
    const { signature } = await signBody({ bodyBuffer, secret: 'please-change-me' });

    const response = await app.request('/api/intake-emails/ingest', { method: 'POST', headers: { ...headers, 'X-Signature': signature }, body: bodyBuffer });

    expect(response.status).to.eql(401);
    expect(await documents()).to.have.length(0);
  });

  test('an unsigned request is refused and nothing is ingested', async () => {
    const { app, headers, bodyBuffer, documents } = await setup();

    const response = await app.request('/api/intake-emails/ingest', { method: 'POST', headers, body: bodyBuffer });

    expect([400, 401]).to.include(response.status);
    expect(await documents()).to.have.length(0);
  });
});
