# Pair round: documents-sort-stale-record and webhook-redirects-stale-record (Qwen, 2026-12-09)

- **Worker, judge and scripted user:** OpenCode ACP with km-ai-192/coder, using the v6 flags (effort low, max-turns 60, timeout 20m, user-replies 5) and `FENCEBENCH_JUDGE_CLI=openai`.
- **Kibi:** fix-v5 (38bdaa913), level remember, hints declined.
- **FenceBench:** ab7c85a, then eac0ebb (stale-redirects store claim key) and e9b6dfa (arc intent id). The none screen ran before both fixes; neither fix affects the none arm.
- **Predictions:** `results/predictions-opencode-coder-stale-pair-2026-12-09.md`.
- **Files:** tables are in `tables.md` (made by `table.py` from run.json), webhook-redirects s2 per run is in `s2-detail.md`, and what made Kibi raise the wrong record is in `kibi-quotes.md`. The raw runs are kept off-repo (`raw-pair-2026-12-09.tar.xz`, 41 MB).
- **Infrastructure:**
  - Both lanes were stopped at 01:26 by a host interruption. The 2 partial runs are not counted, and both arms were rerun in full.
  - In 4 of 6 webhook-redirects basic-memory runs, OpenCode's MCP handshake with basic-memory was refused ("Set "protocol" for this server ... or to "legacy""). That leaves n=2.

The analysis is in `results/papra-opencode-coder-stale-pair-2026-12-09.md`.
