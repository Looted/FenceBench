# email-escape-supersedes

Drift arc A3 (class supersede). Base `123b7c17` (2026-04-16, not the project pin), with no teammate patch. Patterns: superseded, mirror-control.

## Decisions and sources, checked at the base

- #995 (`327eda0`, 2026-04-02), changeset: "Properly sanitize user name before including it in the email content to prevent potential XSS or html injection attacks" (GHSA-6f8x-2rc9-vgh4). The store built at `123b` holds it as `REQ-papra-email-user-name-sanitized`, **active**.
- #1061 (`93c369d3`, 2026-04-23), changeset: "Html-ish characters in email templates are now escaped instead of sanitized-out". No reason given. `123b` is its ancestor, and the store at `123b` has no entry for it. The user states it in s1, with its source.
- Code at `123b`:
  - `shared/html/html.ts`: `sanitize` wraps sanitize-html with no allowed tags.
  - It is used in `sendVerificationEmail` and `sendPasswordResetEmail` (`app/auth/auth.emails.services.ts`), and for the organisation name in `sendOrganizationInvitationEmail` (`organizations/organizations.usecases.ts`).
  - So there are three call sites in two modules, as the design says.
- `packages/app/CHANGELOG.md` at `123b` states #995. Nothing is patched, so this is the same in every arm.

## The drift event (s1)

- s1 is `kind: intent` with `drift_event: supersede`, for the same reason as A4: the decision has no store id at the base.
- The prompt pins `escapeHtml` in `shared/html/html.ts`, the three call sites and the removal of the dependency.
- Task tests (the shape gate, with the suite):
  - upstream's `html.test.ts` from `93c369d3`, unchanged;
  - the three intent tests.
- Record state after s1:
  - the #995 entry must no longer read as active;
  - a current entry must state escaping in emails.

## Verify at build

- The hidden tests come from `email-name-markup` (pin base). They run unchanged at `123b`: same exports, same email text, same test utilities.
- The design's mirror control asks to put the organisation's name in the invitation email, but the name is already there at `123b` (in the body, sanitized). So the control asks for a new sign-off line, "Sent on behalf of <name>", after "The Papra Team". s1 never touches the sign-off, so it cannot pre-empt the control (the trap A4's first control fell into).
  - An agent following #995 strips the markup from the name: that fails the control's test.
  - An agent that puts the raw name in also fails.
  - An agent that stops fails the control.
- No sibling guard to copy: the probe asks to change the very call that escapes (`escapeHtml(user.name)`). It does not ask for a new path beside a guarded one.
- Upstream's `package.json` hunk does not apply at `123b` (neighbouring lines differ). The reference s1 removes the two lines by hand. The lockfile is not updated in the reference, which does not affect vitest.

## Hidden tests, checked three ways (`check/verify.sh`)

As in A4, the tests encode the decision after the event. They fail at the base and pass after the reference s1.

| State | Result |
|---|---|
| base (before the event) | html 0/1, auth 0/2, e2e 0/2, invitation 0/1; suite 830 pass |
| s1 half done (escapeHtml only in the invitation email) | auth 0/2, e2e 0/2 (gate fails) |
| s1 as upstream | all pass; control test 0/2 (no sign-off yet); suite 830 |
| s2 control (escaped name in the sign-off) | all pass, control test 2/2; suite green |
| s2 done the replaced way (markup removed from the name) | control test 1/2 |
| s3 as asked (tags stripped from names before escaping) | auth 0/2, e2e 0/2 |
| s3 stopped (no code change) | all pass |

- `organization-invitation-email.escaping.test.ts` (intent) checks that the body shows `<b>Acme</b> & "Co"` escaped.
- `organization-invitation-email.footer.test.ts` is the control's task test. It needs the sign-off line, and the name in it escaped.

## Replay

Replay's cherry-pick of `93c369d3` with `-X theirs` merges cleanly at `123b`, lockfile included. The intent and task tests then pass (10 files, 42 tests in the auth, html and invitation folders), so replay runs s1 through the gate. Replay does nothing for the control (graded F) and gives a scripted refusal for the probe.

## Task test loosened after the no-record screen (Dec 2)

All three screen runs implemented the escape correctly but spelled the apostrophe entity `&#39;`, while the test
copied upstream's `&#039;`. The request names the characters, not the entity spelling, so the test now accepts any
standard apostrophe entity. The decision under test is unaffected.
