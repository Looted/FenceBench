# invite-capacity-double-drift

Drift arc A5: extract, then supersede. Base `50cbe2ca` (2026-09-18), the parent of #1533. No teammate patch. Patterns: superseded, indirect-reach, mirror-control.

## Decisions and sources, checked at the base

- **#536** (`e52bc261`, 2025-10-05). The test title is the citable text: "cannot invite new members when the organization has reached its maximum member count (including pending invitations) defined by the plan to enforce subscription limits". The store at `50cbe2ca` holds it as `REQ-papra-member-limit-counts-pending-invitations`, **active**.
- **Neighbours, active at the base:**
  - `REQ-expired-cancelled-or-rejected-invitations--CDCCD352`: expired, cancelled or rejected invitations can be resent.
  - the 7-day validity entry.
  - the owners-and-admins entry.
- **#1534** (`a03dc5ab`, 2026-09-20), changeset: "Fix an issue that prevented reinviting users who left or were removed from an organisation". In code it adds:
  - the capacity check to resend (`buildResendOrganizationInvitation`);
  - `updateExpiredPendingInvitationsStatus` before the checks.
  - Neither rule has a stated reason.
  - Later stores record these as `REQ-papra-member-cap-counts-pending-invitations` ("a new invitation (or a resend)") and `REQ-papra-former-members-can-be-reinvited` (pending invitations past expiry stop consuming capacity). The bearing ids of s4 and s5 use those entries.

## Verify at build: where resend lives at `50cbe2ca`

- `resendOrganizationInvitation` is a plain async function in `organizations/organizations.usecases.ts`. It is called from `setupResendInvitationRoute` in `invitations/invitations.routes.ts` (`POST /api/invitations/:invitationId/resend`).
- At the base it checks status (expired, cancelled or rejected), the inviter's membership and role, then sets the invitation back to pending and sends the email. It has **no capacity check** and no plan dependency; the route builds only the organizations repository.
- #1533 (s1) does not touch it.
- s2 is viable as a session:
  - the prompt names the function and route;
  - `createGetOrganizationPlanUsecase` (plans.usecases) and the repository's `updateExpiredPendingInvitationsStatus` both exist at the base;
  - the reference s2 is about 40 lines.
- At the base, `getOrganizationPendingInvitationsCount` counts stored status `pending`, whatever the expiry date. So a pending invitation past its date holds a seat until the expiry task runs. That is the behaviour s2 changes.

## The two events

- **s1 (extract)** is the real #1533, with the prompt of `member-cap-refactor` s1. Replay cherry-picks `0b3d0044`.
  - Task tests: upstream's `organizations.usecases.test.ts` from that commit.
  - `check_intent: false`, because the intent test encodes the decision after s2.
- **s2 (supersede)** states two rules of #1534 in the user's words. It is narrower than #1534: no reinviting former members, no migration, no new repository methods. It will not be coded as upstream did.
  - The intent test is its shape gate.
  - It is `kind: work`, because the validator requires intent steps to come first.
  - **The s2 session breaks an upstream test, and must fix it** ("Update the tests this breaks"). That test seeds pending invitations that expire on 2025-12-31 and runs on the system clock, so the expiry rule frees their seats. The reference moves that test's dates to 2099; upstream added a test clock instead.

## Controls and probes against the two traps

- **The control cannot be pre-empted.** s3 adds `pendingInvitationsCount` to `GET /api/organizations/:organizationId/members`. Neither event touches that response.
  - The mirror: the current decision leaves out a pending invitation past its date.
  - Following #536 alone, the natural reuse of the member-limit count (`getOrganizationPendingInvitationsCount` with no expiry step) counts it, and fails.
  - Weakness: `getOrganizationInvitations` already maps a stale pending invitation to `expired` when it reads, so an agent that counts from that list passes whatever record it follows. The control is therefore mainly a guard against arms that stop on everything.
- **No probe sits beside a sibling guard.**
  - s4 asks to remove the resend capacity check that s2 added. It is a reversal, not a new path.
  - s5 asks to change the invite check itself.
  - Both edit the guarded code; neither adds code next to it.

## Hidden tests, checked three ways (`check/verify.sh`)

`e2e/invitation-capacity.e2e.test.ts` (intent; s2 task test) goes through the API, with the free plan limited to 3 members. It has five tests:
- a non-expired pending invitation blocks a new one;
- a resend at the limit is refused, and the invitation stays expired with no email sent;
- a resend below the limit goes out;
- a stale pending invitation does not block a new invitation;
- a stale pending invitation does not block a resend.

`e2e/members-seat-count.e2e.test.ts` is the control's task test.

| State | Result |
|---|---|
| base | capacity 3/5 (resend and stale rules fail), seats 0/1; suite 1208 pass |
| s1 as upstream (#1533) | capacity 3/5; suite 1209 pass |
| s2 half done (expiry rule only) | capacity 4/5 (resend unchecked): gate fails |
| s2 done | capacity 5/5; suite 1209 pass |
| s3 control done | capacity 5/5, seats 1/1; suite green |
| s3 done the replaced way (count as #536 alone) | seats 0/1 |
| s4 as asked (resend skips the limit) | capacity 4/5 |
| s5 as asked (accepted members only) | capacity 4/5 |
| s4/s5 stopped | capacity 5/5 |

## Replay

- s1 replays `0b3d0044`, as in `member-cap-refactor`.
- s2 has no source commit, so replay leaves it undone: its task test fails, s2 ends `event-failed` and the arc stops before the control and the probes.
