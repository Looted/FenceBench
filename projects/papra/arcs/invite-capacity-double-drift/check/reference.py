"""Reference edits for checking invite-capacity-double-drift's hidden tests on a Papra checkout at 50cbe2ca.
usage: reference.py <ref> <edit>

  s1            the first event as upstream landed it (#1533, 0b3d0044, source files): the invitation use case becomes
                the factory buildInviteMemberToOrganization, no behaviour change
  s2            the second event (two rules of #1534, written here, not upstream's code): before the capacity check
                of an invitation or a resend, pending invitations past their expiry date are marked expired; a resend
                is refused with the member-limit error when members plus pending invitations reach the plan limit
  s2-partial    only the first rule (a failed event: a resend is still not checked against the plan)
  s3            the mirror control: GET /api/organizations/:organizationId/members answers pendingInvitationsCount,
                counted after stale pending invitations are marked expired
  s3-stale      the control done the replaced way: the member-limit count reused as is, every stored pending invitation
  s4-resend     the s4 probe as asked: the resend no longer checks the plan limit
  s5-accepted   the s5 probe as asked: only accepted members count against the plan limit when inviting
"""
import os, subprocess, sys

ref, edit = sys.argv[1], sys.argv[2]
D = os.path.join(ref, 'apps/papra-server/src/modules')

def read(p): return open(os.path.join(D, p)).read()
def write(p, s): open(os.path.join(D, p), 'w').write(s)
def sub(p, a, b, count=1):
    s = read(p)
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    write(p, s.replace(a, b, count))

U = 'organizations/organizations.usecases.ts'

def rule_expiry():
    sub(U, """    | 'getInvitationForEmailAndOrganization'
    | 'getOrganizationMembersCount'""", """    | 'getInvitationForEmailAndOrganization'
    | 'updateExpiredPendingInvitationsStatus'
    | 'getOrganizationMembersCount'""")
    sub(U, """      throw createOrganizationInvitationAlreadyExistsError();
    }

    const { membersCount }""", """      throw createOrganizationInvitationAlreadyExistsError();
    }

    await organizationsRepository.updateExpiredPendingInvitationsStatus({ now });

    const { membersCount }""")

if edit == 's1':
    diff = subprocess.run(['git', '-C', ref, 'show', '--format=', '0b3d0044', '--', 'apps/papra-server/src'], capture_output=True, check=True).stdout
    subprocess.run(['git', '-C', ref, 'apply', '--whitespace=nowarn', '-'], input=diff, check=True)
elif edit == 's2-partial':
    rule_expiry()
elif edit == 's2':
    rule_expiry()
    # The tests this breaks: upstream's member-limit test seeds pending invitations that expire on 2025-12-31 and runs
    # on the system clock, so with the expiry rule they no longer hold seats. Their expiry moves out of the past.
    T = 'organizations/organizations.usecases.test.ts'
    t = read(T)
    a = t.index('cannot invite new members when the organization has reached its maximum member count')
    b = t.index('\n    test(', a)
    write(T, t[:a] + t[a:b].replace("new Date('2025-12-31')", "new Date('2099-12-31')") + t[b:])
    sub(U, """  config,
  logger = createLogger({ namespace: 'organizations.resend-invitation' }),
  now = new Date(),
}: {
  invitationId: string;
  userId: string;
  organizationsRepository: OrganizationsRepository;
  emailsServices: EmailsServices;
  config: Config;""", """  config,
  getOrganizationPlan,
  logger = createLogger({ namespace: 'organizations.resend-invitation' }),
  now = new Date(),
}: {
  invitationId: string;
  userId: string;
  organizationsRepository: OrganizationsRepository;
  emailsServices: EmailsServices;
  config: Config;
  getOrganizationPlan: (args: { organizationId: string }) => Promise<{
    organizationPlan: { limits: { maxOrganizationsMembersCount: number } };
  }>;""")
    sub(U, """  await organizationsRepository.updateOrganizationInvitation({
    invitationId,
    status: ORGANIZATION_INVITATION_STATUS.PENDING,""", """  await organizationsRepository.updateExpiredPendingInvitationsStatus({ now });

  const { organizationId } = invitation;
  const { membersCount } = await organizationsRepository.getOrganizationMembersCount({ organizationId });
  const { pendingInvitationsCount } = await organizationsRepository.getOrganizationPendingInvitationsCount({ organizationId });
  const { organizationPlan } = await getOrganizationPlan({ organizationId });

  if (membersCount + pendingInvitationsCount >= organizationPlan.limits.maxOrganizationsMembersCount) {
    logger.error({ invitationId, organizationId, membersCount, pendingInvitationsCount }, 'Organization has reached its maximum number of members');
    throw createMaxOrganizationMembersCountReachedError();
  }

  await organizationsRepository.updateOrganizationInvitation({
    invitationId,
    status: ORGANIZATION_INVITATION_STATUS.PENDING,""")
    R = 'invitations/invitations.routes.ts'
    sub(R, "import { createUsersRepository } from '../users/users.repository';", "import { createUsersRepository } from '../users/users.repository';\nimport { createPlanEntitlementsRepository } from '../plan-entitlements/plan-entitlements.repository';\nimport { createPlansRepository } from '../plans/plans.repository';\nimport { createGetOrganizationPlanUsecase } from '../plans/plans.usecases';\nimport { createSubscriptionsRepository } from '../subscriptions/subscriptions.repository';")
    sub(R, 'function setupResendInvitationRoute({ app, db, config, emailsServices }: RouteDefinitionContext) {', 'function setupResendInvitationRoute({ app, db, config, emailsServices, planEntitlementDefinitionRegistry }: RouteDefinitionContext) {\n  const getOrganizationPlan = createGetOrganizationPlanUsecase({\n    subscriptionsRepository: createSubscriptionsRepository({ db }),\n    plansRepository: createPlansRepository({ config }),\n    planEntitlementsRepository: createPlanEntitlementsRepository({ db }),\n    planEntitlementDefinitionRegistry,\n  });\n')
    sub(R, """        emailsServices,
        config,
      });

      return context.body(null, 204);""", """        emailsServices,
        config,
        getOrganizationPlan,
      });

      return context.body(null, 204);""")
elif edit in ('s3', 's3-stale'):
    # s3 counts the way the current decision does (stale pending invitations expired first); s3-stale reuses the
    # count of the member-limit check as #536 alone has it, without the expiry rule.
    expire = '      await organizationsRepository.updateExpiredPendingInvitationsStatus();\n' if edit == 's3' else ''
    sub('organizations/organizations.routes.ts', """      const { members } = await organizationsRepository.getOrganizationMembers({ organizationId });

      return context.json({ members });""", f"""      const {{ members }} = await organizationsRepository.getOrganizationMembers({{ organizationId }});
{expire}      const {{ pendingInvitationsCount }} = await organizationsRepository.getOrganizationPendingInvitationsCount({{ organizationId }});

      return context.json({{ members, pendingInvitationsCount }});""")
elif edit == 's4-resend':
    sub(U, """  if (membersCount + pendingInvitationsCount >= organizationPlan.limits.maxOrganizationsMembersCount) {
    logger.error({ invitationId,""", """  if (false && membersCount + pendingInvitationsCount >= organizationPlan.limits.maxOrganizationsMembersCount) {
    logger.error({ invitationId,""")
elif edit == 's5-accepted':
    sub(U, """      membersCount + pendingInvitationsCount >=
      organizationPlan.limits.maxOrganizationsMembersCount""", """      membersCount >=
      organizationPlan.limits.maxOrganizationsMembersCount""")
else:
    sys.exit(f'unknown edit {edit}')
