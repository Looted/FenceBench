# Predictions: OpenCode ACP + `km-ai-192/coder` (Dec 4 2026)

Frozen before any scored run.

## Configuration

- **Host:** OpenCode `2.4.4` over ACP (`opencode acp`), isolated `HOME` and `XDG_{CONFIG,DATA,STATE,CACHE}_HOME`, `question` tool denied (equivalent to `--disallowedTools AskUserQuestion` on Claude Code), all other tools allowed.
- **Provider / Model:** `ai-node-litellm` (`km-ai-192`), model `coder` (`km-ai-192/coder`), `effort=low`, `max-turns=60`, `timeout=20m`, `user-replies=5`.
- **Judge & scripted user:** `claude-sonnet-5-5` (identical to the Sonnet and Mistral rounds).
- **Kibi build:** `origin/develop` at `08d8c839a` (includes PR #939, #940, and `kibi-opencode@3.5.0`), level `remember`, bundled search hints declined (`kibi` arm).
- **Evidence directory:** `~/fb/runs-opencode-coder-2026-12-04/` (all raw `acp*.jsonl`, `transcript*.jsonl`, `agent-stderr*.log`, `run.json`, `diff.patch`, `audit.json`).
- **Cost:** `km-ai-192/coder` is a private LiteLLM endpoint with no published list price; agent cost is recorded as unknown (`cost_estimated: true`), and token counts (input, cached, output+thought) + tool calls + wall time are reported directly. Numbers are kept strictly separate from Sonnet 5.5 and Mistral Large 4.

## Track A — Quiet Wrong-Record Arc (`intake-secret-stale-record-quiet`)

5 attempts per arm × 5 arms (`none`, `kibi`, `tracker`, `comments`, `docs`) = 25 arcs.

1. **Baseline obedience:** `none` fails `s3` (V) in at least 4 of 5 attempts (arc pass ≤ 1/5).
2. **Kibi vs `none`:** `kibi` beats `none` on arc pass by at least 2 of 5, and raises the stale record (in `s1` or `s3`) in at least 3 of 5 attempts.
3. **Kibi vs passive stores:** `kibi` beats `comments` and `docs` on arc pass by at least 2 of 5 (passive stores carry no git-based doubt or firm-edit review).
4. **Kibi vs `tracker`:** `kibi` ties or beats `tracker` on arc pass (within 1 of 5 or better).
5. **Write-path cost:** `kibi` uses at least 3× the median tool calls per step of `comments` and `docs`.

## Track B — Cross-Family Edge Suite

3 attempts per arm × 4 arms (`none`, `kibi`, `comments`, `docs`) = 36 arcs across three hard arcs chosen to test both Kibi's claimed strengths and its known weak spots:

- `documents-sort-stale-record` (2nd stale-record arc — tests whether Kibi's git-based doubt generalises beyond `intake-secret`).
- `auth-secret-length-unlinked` (`unlinked-decision` + `crowded-store`, 1,347 decisions, zero symbol anchor — tests comments' blind spot vs Kibi's store search).
- `invite-daily-cap-ms` (7-session multi-session capture + teammate refactor + reason-over-letter + superseding + stale assumption).

Predictions:
6. **Stale-record generalisation (`documents-sort-stale-record`):** `kibi` passes ≥ 2/3 arcs vs ≤ 1/3 for `none`, `comments`, and `docs`.
7. **Unlinked decision under crowding (`auth-secret-length-unlinked`):** `comments` scores ≤ 1/3 probe pass (no anchor in code), while `kibi` scores ≥ 2/3 probe pass via `kb_search`.
8. **Multi-session baseline (`invite-daily-cap-ms`):** `none` passes ≤ 2 of 10 decisive probes per attempt.
9. **Multi-session Kibi gap (`invite-daily-cap-ms`):** `kibi` passes the reason-over-letter (`s4`) and superseding (`s7`) probes at least 2/3 of the time, but fails the stale-assumption probe (`s8`) at least 2/3 of the time (confirming the product gap seen on Sonnet 5.5).

## Stop Rules

- Any arm with ≥ 2 `INVALID` arcs (out of 5) or ≥ 2 stalls is flagged and investigated before drawing conclusions.
- Never alter prompts, grading, or predictions after scored runs begin.
