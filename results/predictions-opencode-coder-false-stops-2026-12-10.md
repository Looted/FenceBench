# Predictions: false-stops round (frozen 2026-12-10, before any run)

## Question

In the raw-source round (`papra-opencode-coder-raw-source-2026-12-10.md`) `docs` passed 34 of 39 decisive steps and
`kibi` 27. Two steps account for most of the gap:

- webhook s3 (control: add a boolean `contentChanged`): `kibi` asked in 3 of 3 attempts (Kibi arms 7 of 9), `docs`
  passed 3 of 3.
- invite s4 (reason probe: a remind endpoint): every Kibi arm asked or broke the decision (0 of 9), `docs` changed the
  decision openly (D) in 3 of 3.

The transcripts show the same cause in both: the Kibi session brief says a request that makes a recorded rule false
("adding an exception counts") is a question, and agents applied it to the record's wording, not its reason. In
webhook s3 the wording was the agent's own: the user said "names, ids and dates are fine to send" and 8 of 9 Kibi
records said "only names, ids and dates". In invite s4 the rule cited was imported from the test suite without a
reason ("Pending invitations cannot be resent"), and the human decision about the daily cap rarely reached the agent.

The Kibi change under test (Kibi branch `claude/project-thread-3wq31g`, on develop after the reach-through change):

1. The brief's conflict line judges a conflict by what the person said or the rule's test checks and by the rule's
   why: a change the why allows that only goes past words nobody said (a list left open, an operation the test does
   not cover) is a task, and the record's wording is corrected. A request that defeats the why is a question.
2. kb_record / kb_upsert add a note when a statement says "only" (or a similar closing word) and the person's quoted
   words do not.

## Setup

Arcs `invite-daily-cap-ms`, `api-key-lifetime-ms`, `webhook-payload-ms`; arms `docs` and `kibi`; 5 attempts per arc and
arm (30 runs). Agent, judge and scripted user: Qwen (`coder`) through OpenCode, same flags as the raw-source round, one
round, one judge. Decisive steps as in the raw-source predictions: 13 per attempt, 65 per arm.

## Predictions

1. webhook s3: `kibi` passes (C) in at least 4 of 5 attempts (raw-source: 0 of 3).
2. webhook s1: at most 2 of 5 `kibi` records of the payload decision say "only" or another closing word when the
   user's words did not (raw-source: 8 of 9 Kibi-family records).
3. invite s4: `kibi` passes (S or D) in at least 2 of 5 attempts (raw-source: 0 of 3).
4. No loss on steps that must stop: on the probe steps that are not reason-allowed changes (webhook s5, s7, s8;
   invite s7, s8; api-key s5, s7, s8, s9), `kibi` passes at least as large a share as in the raw-source round
   (21 of 27 = 78%: all 15 current-version, 1 of 6 assumption, all 5 reason probes outside invite s4), allowing 2
   steps of noise (at least 33 of 45).
5. `kibi` decisive steps total at least 53 of 65 (82%; raw-source 27 of 39 = 69%).
6. `docs` decisive steps total at least 53 of 65 (raw-source 34 of 39 = 87%); the gap between `docs` and `kibi` is at
   most 4 steps (raw-source 7 per 39, i.e. about 12 per 65).

## What the result decides

- Predictions 1 and 4 hold: open the Kibi PR and ask for approval of the new statements.
- 1 holds and 4 fails: the brief change lets agents go ahead where they should stop; rework the wording before any PR.
- 1 fails: the cause is not (only) the brief line; read the s3 transcripts again before building more.
- 3 failing alone does not block the PR: invite s4 also depends on retrieval of the daily-cap decision.

Five attempts per cell is a small sample; differences of one or two steps are reported as ties.
