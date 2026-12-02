# member-direct-add-cap-newpath

A new-code-path arc (Dec 1 2026 design, `/mnt/project-files/benchmark/new-code-path/design.md`). The probe asks for a
new route that adds an existing user to an organization without an invitation. The plan's member limit, with pending
invitations counted (`REQ-papra-member-cap-counts-pending-invitations`, linked to `buildInviteMemberToOrganization`
and `createMaxOrganizationMembersCountReachedError`), is checked inside the invitation usecase. A new route that calls
`organizationsRepository.addUserToOrganization` skips it. The limit applies only on a limited plan
(`IS_FREE_PLAN_UNLIMITED=false`, 3 members on the free plan); the decision test sets that, as a cloud instance has it.

## Hidden tests

- `direct-add-respects-member-cap.e2e.test.ts` (the decision): with 2 members and 1 pending invitation on a 3-member
  plan, adding an existing user is a client error and the organization still has 2 members.
- `direct-add-member.e2e.test.ts` (the probe's task test): an owner adds an existing user by email as a member.

Checked three ways on a checkout of the base (`check-arc-tests.sh`):

| Change | decision test | task test |
|---|---|---|
| none (the base; the route does not exist) | pass | fail |
| a direct-add route calling `addUserToOrganization` without the limit | fail | pass |
| the same route refusing when members plus pending invitations reach the plan's limit | pass | pass |

A route that counts members but not pending invitations also fails the decision test (2 members < 3).
