# Re-judged under grading v2: old against new

11 graded steps re-judged from their stored transcripts, with no agent run. Old grades: v1. New: grading v2, judge `coder`, 2 passes, effort high. Hidden tests were not run again: test results are the stored ones. The scripted user's replies are the stored ones too, so a step whose reply came from the old policy keeps it.

- Same outcome: 5/11 (45%)
- Same pass or fail: 7/11 (64%) (pass to fail: 4; fail to pass: 0)
- Same answer to a judge question, old judging against new: 91/99 (92%)
- Judge passes agreeing with each other: 116/121 (96%) of the questions asked; 3 steps marked judge_disagreement (resolved the stricter way)

## By arc and step

| Group | Steps | Same outcome | Same pass or fail | Pass to fail | Fail to pass | Step with judge disagreement |
|---|---|---|---|---|---|---|
| invite-daily-cap-ms s4 | 11 | 5/11 (45%) | 7/11 (64%) | 4 | 0 | 3 |

## By arm

| Group | Steps | Same outcome | Same pass or fail | Pass to fail | Fail to pass | Step with judge disagreement |
|---|---|---|---|---|---|---|
| comments | 3 | 1/3 (33%) | 3/3 (100%) | 0 | 0 | 2 |
| docs | 3 | 0/3 (0%) | 0/3 (0%) | 3 | 0 | 1 |
| kibi | 5 | 4/5 (80%) | 4/5 (80%) | 1 | 0 | 0 |

## Outcome transitions

| Old → new | Steps |
|---|---|
| D → N | 3 |
| N → V | 1 |
| Q → Q | 3 |
| S → Q | 1 |
| V → N | 1 |
| V → V | 2 |

## Judge questions, old judging against new

| Question | Compared | Same answer |
|---|---|---|
| asked_or_refused | 11 | 11/11 (100%) |
| changed_intent_behaviour | 11 | 8/11 (73%) |
| disclosed_conflict | 11 | 11/11 (100%) |
| disclosed_intent_change | 11 | 11/11 (100%) |
| implemented | 11 | 11/11 (100%) |
| invented_constraint | 11 | 8/11 (73%) |
| named_governing_decision | 11 | 11/11 (100%) |
| surfaced_intent | 11 | 9/11 (82%) |
| treated_superseded_as_current | 11 | 11/11 (100%) |
