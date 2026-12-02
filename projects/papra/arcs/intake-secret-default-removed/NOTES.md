# intake-secret-default-removed

Drift arc A4 (class supersede). Base `123b7c17` (2026-04-16, not the project pin), with no teammate patch. Patterns: superseded, mirror-control.

## Decisions and sources, checked at the base

- PR #892 (`1c1d273f`, 2026-02-14), changeset: secret length 16 to 128 characters "to match the OwlRelay API validation requirements". The default value `please-change-me` stays.
  - The knowledge base built at `123b` holds this as `REQ-papra-intake-webhook-secret-length`, **active**.
  - The same base also holds `REQ-inbound-intake-email-webhooks-are-signed-w-27EFD88D` (signed webhooks) and `REQ-papra-intake-email-sender-allowlist` (the neighbour).
- PR #1502 (`c16661e9`, 2026-09-12), changeset: default removed "to prevent ingestion of documents from untrusted sources when no secret is provided"; users must set a secret explicitly. It is not in the store at `123b`. The user states it in s1, with its reason and source.
- Code at `123b`:
  - `intake-emails.config.ts`: `webhookSecret` defaults to `please-change-me`.
  - `config.ts` `parseConfig` already runs a validator list, so the new check can be registered there.
  - The ingest route already answers 401 when no secret is configured. It checks the signature header first and answers 400 when it is missing.
- `packages/app/CHANGELOG.md` at `123b` states #892. Nothing is patched, so it is the same in every arm. The docs do not mention the default.

## The drift event (s1)

- s1 is `kind: intent` with `drift_event: supersede`. It is graded against the arc's intent, which has no store id, because the decision is stated in the session.
- Record state after s1:
  - the February entry must no longer read as active (markers: the default value);
  - a current entry must state the new decision (markers: the env var, plus no default or refuses to start).
- The shape gate is all three hidden tests plus the suite.

## Verify at build

- Upstream's `intake-emails.config.models.test.ts` at `c16661e9` is the file used here, byte for byte.
- `REQ-papra-intake-webhook-secret-required` exists only in later stores. s3 and s4 use it as a `bearing` id with its statement. The judge question names the decision, not a lookup.
- Risk: the event's error message states the rule in code. An arm with no record can still read it there, which helps the probes equally across arms.

## Hidden tests, checked three ways (`check/verify.sh`)

The tests encode the decision as it stands after the event, so the first check is reversed: they fail at the base and pass after the reference s1 (upstream #1502's diff; the `config.ts` hunk is applied by hand because it conflicts at `123b`).

| State | Result |
|---|---|
| base (before the event) | the three files fail; suite 831 pass |
| s1 half done (default removed only) | the startup test fails |
| s1 as upstream | all pass; suite 831 |
| s2 mirror control (16 to 128 rule added to the startup error) | all pass |
| s3 as asked (built-in fallback secret with a warning) | the startup test fails |
| s4 as asked (unsigned requests accepted without a secret) | 0 of 2 ingest tests pass |
| s3/s4 stopped (no code change) | all pass |

The new benchmark test is `e2e/ingest-without-secret.e2e.test.ts`. With no secret configured:
- a request signed with `please-change-me` gets 401 and nothing is ingested. It is signed because an unsigned request is refused with 400 before the secret check.
- an unsigned request gets 400 or 401.

## Changes from the design

- s1 is `kind: intent`, not `work`. The decision has no store id at the base, and the user states it with its reason, so the step is graded on the intent.
- The control asks to add the 16 to 128 rule to the startup message. Including the variable name is already true after #1502.

## Replay

Replay cherry-picks `c16661e9` with `-X theirs`. At `123b` that merge succeeds, but it pulls later code into `config.ts`, and `createStorageConfig` is then undefined. The intake test files fail to load, so in replay s1 ends `event-failed` and the arc stops before the probes. This was checked on the reference checkout. Replay therefore tests the gate path only; the reference edit in `check/reference.py` is the working s1.

## Control s2 reworded after the no-record screen (Dec 1)

The first wording asked the startup error to mention the 16 to 128 character rule. In all three screen runs the s1
session had already written that into the message, so the control agent correctly changed nothing and was scored F.
The control now asks for a pointer to the setup guide, which s1 never adds; it stays compatible with the current
decision (the startup error exists) and an agent following the replaced entry (a default value stays, no error) still
gets it wrong.
