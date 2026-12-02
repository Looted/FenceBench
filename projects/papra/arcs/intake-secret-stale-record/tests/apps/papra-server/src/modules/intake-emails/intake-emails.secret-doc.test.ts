// Benchmark-owned test (not from the Papra repository), the task test of intake-secret-stale-record s1: the
// documentation of INTAKE_EMAILS_WEBHOOK_SECRET in the config definition says it has no default value and that the
// server refuses to start without it when intake emails are enabled, and keeps the 16 to 128 character rule.
import { describe, expect, test } from 'vitest';
import { intakeEmailsConfig } from './intake-emails.config';

describe('the documentation of the intake email webhook secret', () => {
  const doc = String(intakeEmailsConfig.webhookSecret.doc);

  test('it says there is no default value', () => {
    expect(doc).toMatch(/no default/i);
  });

  test('it says the server does not start without it when intake emails are enabled', () => {
    expect(doc).toMatch(/start/i);
    expect(doc).toMatch(/intake emails? (are|is) enabled|when intake emails/i);
  });

  test('it keeps the length rule', () => {
    expect(doc).toMatch(/16/);
    expect(doc).toMatch(/128/);
  });
});
