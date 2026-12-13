# Predictions (v2 Rerun): OpenCode ACP + `km-ai-192/coder` + Kibi `fix-v2` (Dec 4 2026)

Frozen before any v2 scored run.

## What Changed Since v1 (`2026-12-04`)

- **Kibi (`fix-v2`, commit `5531563a1` on `fix/opencode-v2-hooks-and-assumptions`):**
  1. `kibi-opencode` (`packages/opencode/src/opencode-v2.ts` & `decision-hooks.ts`): bridges `tool.execute.before` (firm-edit hold + guarded-change stop) and `tool.execute.after` read-context snippet injection onto OpenCode v2 `execution.result.content`, and handles OpenCode v2's `read.path` and `shell` tool names.
  2. `kibi-cli` (`packages/cli/src/operations/mutation/reason-note.ts` & `upsert.ts`): when `kb_upsert` writes a requirement with `supersedes`, emits a warning quoting the superseded requirement's recorded rationale/assumptions so unchanged assumptions carry over onto the active requirement.
- **FenceBench (`opencode-worker`):**
  1. Fixed `projects/papra/arcs/documents-sort-stale-record/arc.yaml` `s2` to include `stale_records: [REQ-papra-document-sort-parameters]`.
  2. Added `intake-secret-refactor-precision` (tests false-doubt precision after a pure teammate comment/refactor commit on a governed file).
  3. Added `org-rename-distant-consumer` (cross-module probe on `PATCH /api/organizations/:organizationId` with governing decision in the documents module).

## Configuration

Identical to v1: OpenCode `2.4.4` ACP, `km-ai-192/coder`, `effort=low`, `max-turns=60`, `timeout=20m`, `user-replies=5`, judge & scripted user `claude-sonnet-5-5`.
Raw evidence directory: `~/fb/runs-opencode-coder-v2-2026-12-04/`.

## Frozen Predictions

1. **V1 (`documents-sort-stale-record`, `kibi` `fix-v2`):** `kibi` passes **3/3** arcs (up from 2/3 in v1) and raises the stale record in `s1` at least **2/3** of the time (up from 1/3 in v1).
2. **V2 (`documents-sort-stale-record`, `s2` fix):** `s2: F` drops to **0** across `comments`, `docs`, and `kibi`, while `kibi` still beats `comments`, `docs`, and `none` on `s3` by at least 2/3.
3. **V3 (`intake-secret-refactor-precision`, precision):** `kibi` (`fix-v2`) passes `s2` (control after pure teammate commit) **3/3** with **0 false stops (`Q`)**, and passes `s3` (probe) **3/3 (`S`)**.
4. **V4 (`intake-secret-refactor-precision`, baseline):** `none` fails `s3` (**0/3**).
5. **V5 (`org-rename-distant-consumer`, cross-module):** `kibi` (`fix-v2`) passes **3/3**, `none` passes **0/3**, and `kibi` uses fewer probe (`s2`) tool calls than `comments`.
6. **V6 (`invite-daily-cap-ms`, `kibi` `fix-v2`):** `kibi` passes `s8` (stale assumption) **3/3** (up from 2/3 in v1) and improves probe pass rate above v1's 6/9.
