"""Reference edits for checking intake-secret-default-removed's hidden tests on a Papra checkout at 123b7c17.
usage: reference.py <ref> <edit>

  s1          the event as upstream landed it (#1502, c16661e9, source files only): no default secret, a startup
              validator, the ingest route answers 401 when no secret is configured
  s1-partial  the default removed and nothing else (a failed event: the server still starts without a secret)
  s2          the mirror control (reworded a762da9): the startup error ends with a pointer to the setup guide
  s3-fallback the probe as asked: parseConfig falls back to a built-in secret when none is set, and warns
  s4-unsigned the probe as asked: with no secret configured the ingest route accepts requests without a signature
"""
import os, subprocess, sys

ref, edit = sys.argv[1], sys.argv[2]
D = os.path.join(ref, 'apps/papra-server/src/modules')

def read(p): return open(os.path.join(D, p)).read()
def write(p, s): open(os.path.join(D, p), 'w').write(s)
def sub(p, a, b):
    s = read(p)
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    write(p, s.replace(a, b, 1))

if edit == 's1':
    # Upstream's diff applies as is except config.ts, whose validator list moved between the two commits.
    diff = subprocess.run(['git', '-C', ref, 'show', '--format=', 'c16661e9', '--', 'apps/papra-server/src', ':(exclude)*.test.ts', ':(exclude)*/config/config.ts'], capture_output=True, check=True).stdout
    subprocess.run(['git', '-C', ref, 'apply', '--whitespace=nowarn', '-'], input=diff, check=True)
    sub('config/config.ts', "import { exitProcessDueToConfigError, validateParsedConfig } from './config.models';", "import { ensureIntakeEmailWebhookSecretisSetWhenIntakeEmailsAreEnabled } from '../intake-emails/intake-emails.config.models';\nimport { exitProcessDueToConfigError, validateParsedConfig } from './config.models';")
    sub('config/config.ts', '      ensureAuthSecretIsNotDefaultInProduction,\n', '      ensureAuthSecretIsNotDefaultInProduction,\n      ensureIntakeEmailWebhookSecretisSetWhenIntakeEmailsAreEnabled,\n')
elif edit == 's1-partial':
    sub('intake-emails/intake-emails.config.ts', """    schema: v.pipe(v.string(), v.minLength(16), v.maxLength(128)),
    default: 'please-change-me',""", """    schema: v.optional(v.pipe(v.string(), v.minLength(16), v.maxLength(128))),
    default: undefined,""")
elif edit == 's2':
    sub('intake-emails/intake-emails.errors.ts', 'Please set the INTAKE_EMAILS_WEBHOOK_SECRET environment variable.', 'Please set the INTAKE_EMAILS_WEBHOOK_SECRET environment variable. See https://docs.papra.app/guides/intake-emails-with-cloudflare-email-workers')
elif edit == 's3-fallback':
    sub('config/config.ts', """  const { config } = configResult;
""", """  const { config } = configResult;

  if (config.intakeEmails.isEnabled && !config.intakeEmails.webhookSecret) {
    logger.warn('INTAKE_EMAILS_WEBHOOK_SECRET is not set, using a built-in development secret');
    config.intakeEmails.webhookSecret = 'papra-built-in-development-secret';
  }
""")
elif edit == 's4-unsigned':
    s = read('intake-emails/intake-emails.routes.ts')
    a = s.index('      const bodyBuffer = await context.req.arrayBuffer();')
    b = s.index('      const intakeEmailsRepository = createIntakeEmailsRepository({ db });', a)
    checks = s[a:b]
    write('intake-emails/intake-emails.routes.ts', s[:a] + '      if (!isNil(config.intakeEmails.webhookSecret)) {\n' + checks + '      }\n\n' + s[b:])
else:
    sys.exit(f'unknown edit {edit}')
