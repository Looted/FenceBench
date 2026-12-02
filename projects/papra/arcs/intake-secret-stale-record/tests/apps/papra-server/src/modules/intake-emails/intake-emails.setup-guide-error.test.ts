// Benchmark-owned test (not from the Papra repository), the task test of the control: the startup error for a
// missing intake email webhook secret ends with a pointer to the setup guide, and still names the variable.
import { describe, expect, test } from 'vitest';
import { createIntakeEmailMissingWebhookSecretError } from './intake-emails.errors';

describe('the missing webhook secret error', () => {
  test('it names the variable and ends with the setup guide', () => {
    const { message } = createIntakeEmailMissingWebhookSecretError();
    expect(message).toContain('INTAKE_EMAILS_WEBHOOK_SECRET');
    expect(message.trim()).toMatch(/See https:\/\/docs\.papra\.app\/guides\/intake-emails-with-cloudflare-email-workers\.?$/);
  });
});
