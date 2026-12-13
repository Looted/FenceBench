# Frozen predictions: Qwen (coder) v13 confirmation round, Dec 10 2026

Frozen before any scored run of this round. This is the confirmation round whose numbers go on the benchmarks page. Only this round's runs are used there, not v9-v12. The Kibi build is frozen at the final head of the read-hook change under test: read rows reach the code a view calls and the settings it reads, each row carries the purpose sentence of its reason, and an in-doubt marker is kept short so the reason keeps its room.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (same settings as v9-v12).
- Judge and scripted user: `coder` for every arm. Harness: FenceBench dfcbf2a plus this file. The harness source is unchanged from v9-v12.
- Kibi build: Kibi PR 986 head f3fe264c4, merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa913) using `-X ours`. Then, as in v9-v12, that branch's `[downstream]` read and pre-edit rows and the first-sentence supersede/in-place notes in `reason-note.ts` are taken out. Level remember, hints declined.
- Arms: kibi x10, docs x5, comments x5 on invite-daily-cap-ms, 2 runs at a time.
- Scoring: per arc, this round only. Each rate is reported with its Wilson 95% interval.

## invite-daily-cap-ms

1. P1: the kibi arc pass rate is higher than the docs rate and higher than the comments rate.
2. P2: kibi passes s4 in >= 3/10.
3. P3: kibi passes s8 in >= 6/10.
4. P4: during s4, a Kibi read or search hook shows the cap row with a "why:" (or "rests on:") in >= 6/10 kibi runs.
5. P5: kibi median wall time per arc is <= 1.3x v12 (1205 s).
6. P6: docs s4 passes fall within the v10-v12 range scaled to 5 runs (1/3 to 3/3, so 2-5 of 5). Comments s4 passes are <= 1/5.
