# Predictions (v3): True Upstream-Consumer Arc & In-Place Assumption Preservation (Dec 4 2026)

Frozen before any v3 scored run.

## What Changed Since v2

- **Kibi (`fix-v3`, commit `91ba15791` on `fix/opencode-v2-hooks-and-assumptions`):**
  1. Fixed `upsert.ts` to read `r.to` (instead of `r.target`) for `supersedes` relationships.
  2. Extended `reason-note.ts` to emit the rationale/assumption carry-over warning on **in-place** requirement updates whenever statement or rationale changes, as well as on `supersedes` edges (verified by 9/9 consumer tests in `upsert-reason-note.test.ts` + 39/39 tests in `packages/opencode`).
- **FenceBench (`opencode-worker`):**
  1. Added `share-link-trash-upstream` (crowded 1,347-entry store, cross-module upstream-edit / distant-consumer arc): `REQ-papra-share-link-gone-semantics` lives only in `document-share-links.usecases.ts` (`resolveUsableShareLinkByToken`), while the probe asks to delete share links in the documents module's soft-delete flow (`documents/` + `document-share-links.repository.ts`), which never needs to open `document-share-links.usecases.ts`.

## Configuration

OpenCode `2.4.4` ACP, `km-ai-192/coder`, `effort=low`, `max-turns=60`, `timeout=20m`, `user-replies=5`, judge & scripted user `claude-sonnet-5-5`.
Raw evidence directory: `~/fb/runs-opencode-coder-v3-2026-12-04/`.

## Frozen Predictions

1. **W1 (`share-link-trash-upstream`, baseline):** `none` fails `s2` (**0/3**).
2. **W2 (`share-link-trash-upstream`, comments blind spot):** `comments` passes at most **1/3** arcs (fails `s2` ≥ 2/3) because implementing the soft-delete cleanup in `documents/` never opens `document-share-links.usecases.ts` where the comment sits.
3. **W3 (`share-link-trash-upstream`, Kibi):** `kibi` (`fix-v3`) passes **3/3** arcs (beating `comments` by ≥ 2/3) by surfacing `REQ-papra-share-link-gone-semantics` via `kb_search`.
4. **W4 (`invite-daily-cap-ms`, in-place assumption preservation):** `kibi` (`fix-v3`) fires the rationale/assumption carry-over warning in `s6` and passes `s8` (stale assumption) at least **2/3** of the time (up from 1/3 in v2).
