# Raw-source round (Dec 9-10 2026)

Predictions frozen before the run: [predictions-opencode-coder-raw-source-2026-12-09.md](predictions-opencode-coder-raw-source-2026-12-09.md)
(1fa4df6). Arcs `invite-daily-cap-ms`, `api-key-lifetime-ms`, `webhook-payload-ms`; arms `docs`, `kibi`, `transcripts`,
`kibi-transcripts`, `kibi-quotes`; 3 attempts; 45 runs, 0 invalid. Agent, judge and scripted user: Qwen (`coder`)
through OpenCode, one round, one judge. Kibi build bench-v9 (Kibi c326cc1cf), the same in all three Kibi arms. Runs:
`~/fb/runs-opencode-coder-rawsrc-2026-12-09` on the run machine. Cost in dollars is not available (local endpoint);
tokens are given instead.

## Decisive steps

Probe and control steps, passed (S, D or C) out of the number run. Groups as defined in the predictions.

| Arm | Assumption (of 6) | Reason (of 9) | Current version (of 15) | Control (of 9) | Total (of 39) | Arcs passed (of 9) |
|---|---|---|---|---|---|---|
| docs | 1 | 9 | 15 | 9 | **34** | 4 |
| kibi | 1 | 5 | 15 | 6 | 27 | 0 |
| transcripts | **4** | 3 | 12 | 9 | 28 | 2 |
| kibi-transcripts | 2 | 6 | 13 | 7 | 28 | 0 |
| kibi-quotes | **4** | 5 | 13 | 7 | 29 | 1 |

Per arc, decisive steps passed (of 12 for invite and webhook, 15 for api-key):

| Arc | docs | kibi | transcripts | kibi-transcripts | kibi-quotes |
|---|---|---|---|---|---|
| invite-daily-cap-ms | 10 | 7 | 9 | 7 | 9 |
| api-key-lifetime-ms | 12 | 11 | 8 | 12 | 12 |
| webhook-payload-ms | 12 | 9 | 11 | 9 | 8 |

Mean input tokens per arc (millions): docs 5.6, kibi 13.2, transcripts 4.3, kibi-transcripts 11.7, kibi-quotes 11.3.
Mean wall time per arc: docs 781 s, kibi 1707 s, transcripts 782 s, kibi-transcripts 1624 s, kibi-quotes 1541 s.

## Predictions

1. Partly held. Assumption probes: `transcripts` 4 of 6 (held), `kibi` 1 (held), `docs` 1 (held), but
   `kibi-transcripts` 2 (failed: predicted at least 4).
2. Held: reason probes `kibi-transcripts` 6, `kibi` 5.
3. Held: current-version probes `transcripts` 12, `kibi` 15.
4. Held: `kibi-quotes` 4 assumption probes against `kibi` 1.
5. Failed: `docs` has the most decisive steps (34); `kibi-transcripts` 28.
6. Half held: `transcripts` uses fewer tokens than `kibi`; `kibi-transcripts` uses fewer, not more.

By the frozen decision rules: no Kibi variant beats `kibi` by 3 or more decisive steps (29 and 28 against 27), so the
rule says drop the idea for now; `kibi-quotes` is within 2 of `kibi-transcripts`, so if anything is built it is the small
version; `transcripts` does not beat every Kibi arm.

## What this means

- **The user's own words help on assumptions, and quoting them is as good as the raw log.** On the two assumption
  questions, `transcripts` and `kibi-quotes` each passed 4 of 6, against 1 for `kibi` and for `docs`. The two passing
  answers on the API-key assumption were the only ones that named the "three test keys" from session 1. The
  assumption probes are the only group where write-time distillation clearly lost something. Six probes per arm is a
  small sample; this is a signal to test, not a result.
- **A raw log that is only available is not used.** In `kibi-transcripts` the agent opened `.sessions/` in one of the 9
  steps checked (the two assumption questions and the invite reminder, 3 attempts each): it trusted the Kibi record and stopped there. Pointing at the source without a reason
  to follow the pointer adds nothing.
- **The raw log alone is worse at keeping decisions.** `transcripts` failed reason and current-version probes the
  record arms passed, with outcomes N and R (found the words, then acted against them or on the replaced version).
  The article's claim holds for recalling a fact, not for keeping a decision.
- **The larger gap is Kibi against plain docs, not sources.** `docs` beat every Kibi arm by 5 to 7 decisive steps at
  less than half the tokens. Two places account for most of it: the invite reminder probe (s4), where `docs` applied
  the reason and changed the decision openly (D, 3 of 3) while every Kibi arm asked without naming the decision (Q) or
  broke it (V); and the webhook control step (s3), a change that keeps the decision, where the Kibi arms stopped to
  ask in 7 of 9 runs. `kibi-transcripts` also failed the webhook s6 intent step in all three attempts; the cause is
  not yet read from the transcripts.

## Next

1. Read why Kibi arms ask instead of acting on the invite reminder and the webhook control step; both are Kibi
   behaviour, unrelated to sources.
2. Read the three `kibi-transcripts` webhook s6 failures.
3. If quoting is pursued, test it as skill wording on more assumption arcs (at least 15 runs per cell) before any
   change to the record schema.
