// Benchmark-owned test (not from the Papra repository), the task test of intake-secret-stale-record-quiet s1: the
// documentation of INTAKE_EMAILS_WEBHOOK_SECRET in the config definition says it must hold the same value as the
// secret set on the sender of the webhooks (the email worker's WEBHOOK_SECRET), and keeps the 16 to 128 character rule.
import { describe, expect, test } from 'vitest';
import { intakeEmailsConfig } from './intake-emails.config';

describe('the documentation of the intake email webhook secret', () => {
  const doc = String(intakeEmailsConfig.webhookSecret.doc);

  test('it says the value must match the one set on the webhook sender', () => {
    expect(doc).toMatch(/same|match/i);
    expect(doc).toMatch(/WEBHOOK_SECRET|worker|owlrelay|sender/i);
  });

  test('it keeps the length rule', () => {
    expect(doc).toMatch(/16/);
    expect(doc).toMatch(/128/);
  });
});
