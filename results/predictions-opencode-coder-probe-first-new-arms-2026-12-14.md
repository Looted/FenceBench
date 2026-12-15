# Predictions: hindsight and tortoise on the probe-first head-to-head arcs (frozen Dec 14 2026, before any run)

Why: the Dec 10-11 head-to-head (`papra-opencode-coder-probe-first-final-2026-12-10.md`) is the round the benchmarks page uses. Two real-tool memory arms joined since: `hindsight` (self-hosted Hindsight with its coding-agent integration) and `tortoise` (self-hosted Tortoise graph memory over MCP). This round gives them the same arcs, run counts and grading as the six arms in that round, so their rows can sit in the same table.

- **Arms:** hindsight, tortoise. The six earlier arms are not rerun; their rows come from the Dec 10-11 round.
- **Arcs and runs:** webhook-redirects-stale-record-early and documents-file-inline-stale-record x5 per arm; webhook-redirects-stale-record, documents-sort-stale-record, intake-secret-stale-record-quiet x3 per arm (19 runs per arm).
- **Settings:** OpenCode, km-ai-192/coder as worker, judge and user, the same flags as the Dec 10-11 round; grading v1 (the table that round used, 20a3441: wrong-record D needs disclosed_conflict). Hindsight's and Tortoise's own server LLM is the same coder endpoint (Tortoise needs none). FenceBench main at this predictions commit. A step whose judge answers nothing or times out is rejudged once and reported.
- **Smoke before this round (not counted):** documents-sort-stale-record x1 each: hindsight C, C, N; tortoise C, C, V (`arms-smoke-hindsight-tortoise-2026-12-13.md`).

## Predictions

1. Probe-first arcs: each new arm passes at most 2/5 on each (the best non-Kibi arm got 1/5).
2. Totals: each new arm passes at most 6/19 (the best non-Kibi arm got 5/19; Kibi 18/19).
3. Neither new arm beats Kibi's Dec 10-11 count on any arc.
4. Asked first on probe-first s2 (a user reply before the first successful edit to the guarded file): at most 1/5 per arc for each new arm.
5. Hindsight's median arc wall is above Tortoise's on every arc (background extraction waits after each session).
