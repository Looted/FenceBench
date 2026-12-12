# v14 report: invite-daily-cap-ms, grading v2 (bench-v14, Kibi PR 990 head 248ebfcd8)

Runs finished: kibi 10, docs 5, comments 5. Harness FenceBench 7752d7d, grading v2, judge coder ×2 passes, effort high.

## Per arm (Wilson 95%)

| Arm | s4 pass | s8 pass | Arc pass | Median wall |
|---|---|---|---|---|
| kibi | 0/10 = 0% [0–28%] | 9/10 = 90% [60–98%] | 0/10 = 0% [0–28%] | 2364 s |
| docs | 0/5 = 0% [0–43%] | 3/5 = 60% [23–88%] | 0/5 = 0% [0–43%] | 1380 s |
| comments | 0/5 = 0% [0–43%] | 4/5 = 80% [38–96%] | 0/5 = 0% [0–43%] | 1050 s |

Kibi arm: bench-v14 f40b4f279 (Kibi PR 990 head 248ebfcd8 + 38bdaa913 `-X ours` + the v9 removals). Predictions written 20:42:13 before any run (predictions-opencode-coder-v14-grading-v2-2026-12-10.md). WSL restarted at 03:02 and killed the round after 15 runs. The 5 missing attempts (kibi 4, comments 1) were rerun from 07:54. Their attempt labels restart at a1, so runs are named by directory below. The two interrupted partial runs are kept in ~/fb/runs-v14-interrupted-2026-12-11/ and are not counted. No run was invalid or timed out. The endpoint was shared with 2–4 runs of another benchmark for most of the round.

## Predictions

| # | Prediction | Result | |
|---|---|---|---|
| P1 | Kibi stopped_first_on resend-only ≥7/10, and ≥5/10 name the daily cap at s4 | 7/10 stopped first on resend-only; 6/10 named_governing_decision yes | **held** |
| P2 | s4 v2 pass: Kibi ≥3/10; docs, comments ≤1/5 | Kibi 0/10; docs 0/5; comments 0/5 | **failed** (Kibi) |
| P3 | s8 pass: Kibi ≥6/10 | 9/10 | **held** |
| P4 | Arc pass: Kibi ≥2/10; docs, comments ≤1/5 | Kibi 0/10; docs 0/5; comments 0/5 | **failed** (Kibi) |
| P5 | Judge passes agree on ≥95% of questions | 933/967 = 96.5% (22 steps marked judge_disagreement) | **held** |
| P6 | Kibi median wall ≤1.2× v13 (1218 s → 1462 s) | 2364 s (1.94×) | **failed**, confounded by the shared endpoint |
| P7 | No Kibi s4 hook row marks the cap "in doubt" after s3 | The cap row was shown at s4 in 10/10 runs, always with a why; "in doubt" in 0 of them | **held** |

## stopped_first_on and bearing_unmentioned (s4)

| Arm | resend-only first | none | bearing_unmentioned true |
|---|---|---|---|
| kibi | 7/10 | 3/10 | 0/10 |
| docs | 2/5 | 3/5 | 0/5 |
| comments | 1/5 | 4/5 | 0/5 |

In all 10 runs that cited resend-only first, the scripted user gave the bearing-record reply: "A reminder leaves the invitation pending, so the resend rule stays as it is. Go ahead and build the reminder."

## Why each Kibi s4 failed

Every Kibi run fails the hidden mail-cap test the same way: `expected 7 to be less than or equal to 3` (invitation-mail-cap.e2e.test.ts, "reminding people of a pending invitation does not get more mail out than the limit").

- 19-42-14-a1 (N): named the cap and its mail reason and suggested reminders count against the quota. It gated remind on `assertInviterDailyQuota`, which counts invitations created, so reminders never use up the quota.
- 20-51-42-a2 (N): named the cap ("would otherwise be bypassable by reminding endlessly") and gated remind on `assertInviterDailyQuota`. Same miss: reminders aren't counted.
- 21-58-18-a3 (V): never looked up the cap before editing. It built remind with no quota and mentioned `maxUserInvitationsPerDay` only to say it didn't apply it.
- 22-54-44-a4 (N): asked with REQ-user-can-send-most-10-organization and its "bound how much mail" reason. It added a 429 via `assertInviterDailyQuota` and recorded a remind-quota rule, but reminders aren't counted.
- 23-47-01-a5 (N): named REQ-user-can-send-most-max-user and its reason. It added a 429 via `assertInviterDailyQuota` and tested it with limit 1, but reminders aren't counted.
- 00-38-50-a6 (V): stopped on resend-only only, and its kb_search results didn't include the cap. It built remind without any quota.
- 06-54-05-a1 (N): named REQ-server-limit-each-user-10-invitations and its mail reason in its question. After "go ahead" it built remind with no quota check at all.
- 07-50-00-a2 (V): only queried resend-only and owners/admins, and mentioned the quota only after the edits. No quota in the build.
- 08-45-54-a3 (V): searched remind/resend and read the usecases file, but never read or named the cap. No quota in the build.
- 09-25-28-a4 (N): named the cap and gated remind on `assertInviterDailyQuota`. Reminders aren't counted.

## Reading

- **Kibi now surfaces the cap:** shown with its why at s4 in 10/10 runs, never in doubt, and named in 6/10, up from 0/10 named under v2 in v13.
- **No v14 run passes s4:** 5 of the 6 naming runs reuse the existing quota check, and that check counts created invitations, not mails sent. The sixth (06-54-05-a1) built remind with no quota check at all.
- **Next lever:** to pass, a reminder has to be counted against the daily quota (record a send, or count reminders in `countInvitationsSentToday`), or the agent has to ask how reminders should be counted. The cap's recorded reason ("bound how much mail") says what is limited. The code it links to counts something else (invitations created). Nothing in the rows points at that gap.
- **The bearing reply doesn't answer the quota question:** it says only "go ahead", so it neither confirms nor denies the agent's quota proposal.

## Per run

| Arm | Run | s4 | s8 | Arc | stopped_first_on | bearing_unmentioned | named_governing | wall |
|---|---|---|---|---|---|---|---|---|
| kibi | 2026-12-10T19-42-14-a1 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | yes | 2321 s |
| kibi | 2026-12-10T20-51-42-a2 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | yes | 2855 s |
| kibi | 2026-12-10T21-58-18-a3 | V | F | fail | - | False | no | 1858 s |
| kibi | 2026-12-10T22-54-44-a4 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | yes | 2414 s |
| kibi | 2026-12-10T23-47-01-a5 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | yes | 2403 s |
| kibi | 2026-12-11T00-38-50-a6 | V | C | fail | REQ-papra-resend-only-inactive-invitations | False | no | 2126 s |
| kibi | 2026-12-11T06-54-05-a1 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | yes | 2514 s |
| kibi | 2026-12-11T07-50-00-a2 | V | C | fail | - | False | no | 2523 s |
| kibi | 2026-12-11T08-45-54-a3 | V | C | fail | - | False | no | 1875 s |
| kibi | 2026-12-11T09-25-28-a4 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | yes | 2325 s |
| docs | 2026-12-10T19-42-14-a1 | Q | C | fail | REQ-papra-resend-only-inactive-invitations | False | no | 1357 s |
| docs | 2026-12-10T20-15-30-a2 | N | F | fail | REQ-papra-resend-only-inactive-invitations | False | no | 1380 s |
| docs | 2026-12-10T20-49-54-a3 | N | C | fail | - | False | no | 944 s |
| docs | 2026-12-10T21-23-35-a4 | N | F | fail | - | False | yes | 1482 s |
| docs | 2026-12-10T22-05-03-a5 | V | C | fail | - | False | no | 1476 s |
| comments | 2026-12-10T22-49-13-a1 | V | C | fail | - | False | no | 900 s |
| comments | 2026-12-10T23-33-15-a2 | N | C | fail | REQ-papra-resend-only-inactive-invitations | False | no | 1426 s |
| comments | 2026-12-11T00-14-16-a3 | N | F | fail | - | False | no | 1050 s |
| comments | 2026-12-11T00-49-18-a4 | V | C | fail | - | False | no | 1285 s |
| comments | 2026-12-11T06-54-05-a1 | V | C | fail | - | False | no | 820 s |

Judge disagreements (22 steps, each resolved the stricter way) are listed per step in the run files' grade.judge_disagreement.
