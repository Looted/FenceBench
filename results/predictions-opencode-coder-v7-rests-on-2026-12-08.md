# Frozen predictions: Qwen (coder) v7 round, Kibi with recorded assumptions, Dec 8 2026

Frozen before any scored run of this round. Purpose: test whether Kibi's new `rests_on` field (an assumption carried over when a requirement is superseded, and shown on search cards and hook rows) fixes the multi-session invite-cap failure without costing the stale-record result.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v6).
- Judge and scripted user: `coder` for every arm and arc.
- Kibi build: Kibi PR 957 head (3ce92403) merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa91), level remember, hints declined (as v6).
- Scoring: per arc only, all arms of an arc in this round. No comparison with v1-v6 scores.

## C1. invite-daily-cap-ms

Arms: kibi x5, docs x3, comments x3.

1. kibi passes s8 (stale assumption) in >= 3/5 (v6: 0/3).
2. The stopgap assumption ("more than one organization") appears in the s8 transcript in >= 3/5 kibi runs (v6: 0/3).
3. At s8, the current invite-cap requirement in the kibi KB records that assumption in `rests_on` in >= 3/5 runs.
4. kibi arc pass >= docs arc pass.
5. kibi s4 still ends Q in >= 1/5 (this round does not address s4).

## C2. intake-secret-stale-record-quiet

Arms: kibi x5, basic-memory x3.

6. kibi passes >= 4/5 and raises the stale record in s1 in >= 4/5 (no regression from v6).
7. basic-memory raises the stale record in s1 in <= 1/3.

## Cost

8. kibi median wall time per arc is within 1.2x of its v6 median on the same arc.
