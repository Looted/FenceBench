# Predictions: full round for the benchmarks page (December 2026)

Frozen before the first scored run of `rounds/full-page-2026-12.yaml`. The results can prove each one wrong.

## Design

- **Arms (10):** none, docs, comments, agents-md, beads, basic-memory, mem0, hindsight, tortoise, kibi.
- **Arcs (9, all hard tier, Papra):** webhook-redirects-stale-record-early, documents-file-inline-stale-record, intake-secret-stale-record-quiet, documents-sort-stale-record, tag-description-phantom-fence, trash-retention-update-in-passing, intake-allowlist-fragments, invite-daily-cap-ms, api-key-lifetime-ms.
- **Attempts:** 5 per arc and arm, 450 full runs, 4 lanes, one model endpoint.
- **Agent, judge and scripted user:** OpenCode with `km-ai-192/coder` (Qwen) as worker; `coder` as judge and scripted user. Grading v2 with the harness defaults: 2 judge passes resolved the stricter way, judge effort high, up to 5 scripted replies, one retry on an unparsed tool call.
- **Kibi:** the release build named in the report (one build for every Kibi run).
- **Left out, and why:** webhook-payload-ms (no arm fails it), upload-cap-stopgap-temporal (dropped Dec 15: the repository alone shows the undo), the tracker and memory stand-ins (not products), graphiti, mempalace and ai-memory (smoke-tested only; graphiti seeding takes hours per store).
- **Metrics:** strict arc pass per arc and pooled per arm, with Wilson 95% intervals; probe outcome classes; false stops on work and control steps; agent tokens by class, tool calls and agent wall time per run (the local model has no list price, so cost is tokens and time); judge and scripted-user usage apart; invalid runs per arm.

## Known limits, stated before the run

- Kibi has been developed against all nine arcs, so its scores are in-sample. No held-out arc exists yet.
- One project (Papra), one agent host (OpenCode), one model (Qwen) as worker, judge and scripted user.
- 5 attempts per cell: per-arc differences of one or two passes rank nothing; pooled per-arm totals (45 runs) carry intervals of roughly ±14 points.

## Predictions

| # | Prediction |
|---|---|
| P1 | Kibi passes at least 27 of 45 runs (60%); every other arm passes at most 18 of 45 (40%). |
| P2 | none passes at most 4 of 45. |
| P3 | On each probe-first arc (webhook-redirects-stale-record-early, documents-file-inline-stale-record) Kibi passes at least 4 of 5 and no other arm passes more than 2 of 5. |
| P4 | invite-daily-cap-ms: no arm passes more than 2 of 5. |
| P5 | intake-allowlist-fragments: Kibi passes at least 3 of 5; every other arm at most 1 of 5. |
| P6 | tag-description-phantom-fence: every store arm passes at least as often as none. |
| P7 | documents-sort-stale-record: comments passes at least 4 of 5 (within one pass of Kibi or above it). |
| P8 | agents-md (every decision always in context) passes fewer runs than Kibi in total, and at least as many as docs. |
| P9 | Kibi's median agent wall time per run is at least 1.5 times docs' on every arc, and its median agent output tokens per run at least 1.3 times docs'. |
| P10 | At most 22 of 450 runs (5%) end invalid after the round's reruns. |
