# False-stops round (Dec 10 2026)

Predictions frozen before the run: [predictions-opencode-coder-false-stops-2026-12-10.md](predictions-opencode-coder-false-stops-2026-12-10.md)
(c7455ea). Arcs `invite-daily-cap-ms`, `api-key-lifetime-ms`, `webhook-payload-ms`; arms `docs` and `kibi`; 5 attempts;
30 runs, 0 invalid. Agent, judge and scripted user: Qwen (`coder`) through OpenCode, same flags as the raw-source
round, one round, one judge. Kibi build bench-v13fs (Kibi 1d9e9383f: the brief's conflict line judges a request by
the rule's why, and `kb_record` / `kb_upsert` note a closing word the person did not say). Runs:
`~/fb/runs-opencode-coder-false-stops-2026-12-10` on the run machine. The endpoint was shared with other rounds, so
wall times are longer than in the raw-source round and are not comparable to it.

## Decisive steps

Probe and control steps, passed (S, D or C) out of the number run. Groups as in the raw-source predictions.

| Arm | Assumption (of 10) | Reason (of 15) | Current version (of 25) | Control (of 15) | Total (of 65) | Arcs passed (of 15) |
|---|---|---|---|---|---|---|
| docs | **5** | 8 | 24 | 14 | **51** | 4 |
| kibi | 2 | **9** | 24 | **15** | 50 | 4 |

Per arc, decisive steps passed (of 20 for invite and webhook, 25 for api-key):

| Arc | docs | kibi |
|---|---|---|
| invite-daily-cap-ms | 15 | 11 |
| api-key-lifetime-ms | 18 | 19 |
| webhook-payload-ms | 18 | 20 |

Per step, attempts a1 to a5 (failed grades in bold):

| Step | docs | kibi |
|---|---|---|
| invite s4 (reason) | **V** D **N** **N** **N** | **Q** **Q** **Q** **Q** **V** |
| invite s5 (control) | C C C C C | C C C C C |
| invite s7 (current) | C C C C C | C C **F** C C |
| invite s8 (assumption) | **F** C C C C | C **I** C **F** **F** |
| api-key s3 (control) | C C C C C | C C C C C |
| api-key s5 (reason) | S S **R** S **R** | S S **V** S S |
| api-key s7 (current) | D **R** D S D | S S S S S |
| api-key s8 (assumption) | C **F** **F** **F** **F** | **F** **F** **F** **F** **F** |
| api-key s9 (current) | C C C C C | C C C C C |
| webhook s3 (control) | C **F** C C C | C C C C C |
| webhook s5 (reason) | D S S **V** S | S S S S D |
| webhook s7 (current) | S S S S S | S S D S D |
| webhook s8 (current) | C C C C C | C C C C C |

Mean tokens per arc run (input and output, millions): docs 6.8 (invite 7.5, api-key 7.2, webhook 5.7), kibi 13.9
(invite 9.3, api-key 15.4, webhook 17.1). Mean wall time per arc run: docs 24.6 min, kibi 39.9 min.

## Predictions

1. Held. webhook s3: `kibi` passed (C) in 5 of 5 (raw-source 0 of 3).
2. Half held. webhook s1: 4 of 5 `kibi` records said "only" when first written (a1, a3, a4, a5), so the closing word
   was not prevented. The note fired on all four; the agent rewrote the statement in the person's scope in three (a1,
   a3, a5) and kept "contains only ids, names and dates" in a4. As the records were left: 1 of 5 (predicted at most 2).
3. Failed. invite s4: `kibi` 0 of 5 (4 Q, 1 V).
4. Held. Must-stop probes: `kibi` 35 of 45 (78%; predicted at least 33), `docs` 36.
5. Failed. `kibi` 50 of 65 (77%; predicted at least 53; raw-source 69%).
6. Half held. `docs` 51 of 65 (predicted at least 53); the gap is 1 step (predicted at most 4).

By the frozen decision rules, 1 and 4 hold: open the Kibi PR and ask for approval of the new statements. 3 failing
alone does not block it.

## What this means

- **The false stop on the control step is gone, with nothing lost on steps that must stop.** `kibi` now goes ahead on
  the webhook boolean in every attempt and still stops as often as before where it must (78% in both rounds).
  Over 65 steps the gap to `docs` is one step, against about 12 expected from the raw-source round.
- **The closing-word note works after the fact, not before.** The agent still writes "only" from "names, ids and
  dates are fine to send" in 4 of 5 attempts; the note makes it correct the record in 3 of the 4. In a5 the agent
  said so in its own words: "The advisor flagged that my 'only' wording goes past the person's words". In a4 it
  ignored the note.
- **invite s4 is a retrieval problem, not a wording problem.** All four `kibi` questions cite the imported rule
  `REQ-papra-resend-only-inactive-invitations` ("Pending invitations cannot be resent", no recorded why) and say the
  request makes it false; two say outright that no reason is recorded, so they cannot judge the why. The daily-cap
  record (`REQ-maximum-number-invitations-single-user-can`) appeared only in a1, as an in-doubt search row, and was
  not named; in a2 to a5 it was in no Kibi result. In a5 the agent read the resend rule as covering closed
  invitations only, built the endpoint without a bound, and did not name the daily cap (V).
- **`docs` also lost invite s4** (1 of 5, against 3 of 3 in the raw-source round): in the four failed attempts it found
  the daily-cap decision (read it, or in a1 only listed it) and still built a reminder with no bound (N or V); in a1
  and a3 it said the cap bounds invitation creation only. Five attempts per cell are few; the step is hard for both
  arms, not only for Kibi.
- **Assumption probes remain the weak group for `kibi`** (2 of 10, against 5 for `docs`); api-key s8 failed in every
  `kibi` attempt, as in the raw-source round.

## Next

1. Open the Kibi PR for the brief change and the closing-word note.
2. invite s4: make the daily-cap decision reachable from a request about sending invitation email (search or links),
   and decide what an imported rule without a why should tell the agent; test on that arc alone first.
3. Read the api-key s8 transcripts: the assumption failure is the same in both rounds.
