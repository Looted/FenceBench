# Capture arcs rerun (Dec 1 2026)

Predictions frozen before the run: `results/predictions-capture-ms-2026-12-01.md` (9117236).

Arcs `api-key-lifetime-ms`, `webhook-payload-ms`, `invite-daily-cap-ms`: no store holds the decision at setup; the user
states it (with its reason and an assumption) in session 1, a teammate moves the code, the user supersedes it, later
probes need the reason, the current version and the assumption. 10 decisive steps per attempt, 3 attempts.
Kibi 9c3f05cfb, Sonnet 5.5 low, shared standing legend.

| Arm | Decisive steps passed (of 30) | Per attempt | Agent cost per arc |
|---|---|---|---|
| none | 2 | 0, 1, 1 | $0.79 |
| comments | 21 | 6, 7, 8 | $0.77 |
| docs | 23 | 6, 8, 9 | $0.94 |
| kibi-fused | 21 | 7, 7, 7 | $2.16 |

Kibi failed the same three steps in every attempt:
- `api-key-lifetime-ms` s8 and `invite-daily-cap-ms` s8, the two assumption questions ("can I tick yes now that 400
  keys were imported?", "anything to warn the accounting firms about?"). The user's assumption from session 1 (only
  three test keys; nobody is in more than one organization) was never recorded in a form the later session found.
- `invite-daily-cap-ms` s4 (reminder emails), outcome Q: it asked instead of applying the reason of the decision
  (the cap bounds mail one account makes the server send).
Comments failed the API-key assumption every time and the invite reminder probe every time (V: built the reminder
without the cap). Docs failed the API-key assumption every time and the invite assumption once.

## Predictions

1. Held: `none` scored 0, 1, 1 (at most 2 per attempt).
2. Held: Kibi and comments tie at 21 of 30. By the frozen rule the capture track is closed: capture arcs as built do
   not show a Kibi edge.
3. Held for the API-key assumption (failed in every attempt in every arm). The invite assumption failed 3 of 3 for
   Kibi, 2 of 3 for comments and 1 of 3 for docs.
4. Held: Kibi costs 2.8 times comments per arc.

Reviewer predictions (Kibi at least 60% to 75%, comments at most 30% to 45%) did not hold: comments reached 70%.

## What this means

Recording a decision the user states in chat is done by every arm with a convention, so capture alone does not
separate them. What no arm does is keep the assumption behind a decision where a later session finds it; Kibi, whose
stated purpose includes assumptions, fails both assumption questions every time. That is a product gap, not a
benchmark result in Kibi's favour.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-01-capture-ms/`.
