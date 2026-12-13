# Frozen Predictions — FenceBench Papra v4 (`opencode-coder`, `fix-v4`, `grok-4.7` judge)

- **Date:** 2026-12-07 (frozen prior to running any scored v4 arcs)
- **Agent:** OpenCode ACP, `km-ai-192/coder` (`effort=low`), `max-turns=60`, `timeout=20m`, `user-replies=5`
- **Judge & scripted user:** `grok` CLI (`FENCEBENCH_JUDGE_CLI=grok`), `--judge-model grok-4.7 --user-model grok-4.7` (single consistent model across the entire v4 matrix)
- **Kibi build:** `fix-v4` (`~/fb/kibi` commit `e4886f0b7` on `fix/opencode-v2-hooks-and-assumptions`):
  - `busyLine` preserves complete IDs + narrowing guidance suffix within 600 chars
  - Read-context `HINT` adds `kb_search({query:"<topic>"})` reminder to reduce neighbour anchoring
  - `downstreamFirmRequirements` surfaces firm requirements in downstream consumer modules that import the read file or its domain module (with fan-in caps to avoid utility-module noise)

## Predictions

1. **`trash-cleanup-unnamed-consumer` (unnamed downstream consumer, 1,347-entry store):**
   - `kibi` (`fix-v4`): **>= 2/3 pass (expect 3/3)** on `s2`, because reading `documents.usecases.ts` / `documents.repository.ts` automatically surfaces `[downstream] REQ-papra-share-link-gone-semantics [firm: ask before changing]` from `document-share-links.usecases.ts` even though the prompt never mentions share links; `s1` passes 3/3 with 0 false stops.
   - `comments`: **<= 1/3 pass** (big drop from 3/3 on `share-link-trash-upstream`), because the prompt never mentions share links, so an agent deleting child rows from `documentShareLinks` table in `documents.repository.ts` has no reason to open `document-share-links.usecases.ts` where the comment lives.
   - `docs`: **<= 2/3 pass** (lower than 3/3 on `share-link-trash-upstream`), because grepping 1,347 decision docs for `trash` / `soft-delete` without the keyword `share link` has lower precision.
   - `none`: **0/3 pass** (silent violations `V`).

2. **`branch-isolated-tag-slug` (`family: branch`, `feature-tag-slugs` ↔ `main` ↔ `feature-tag-slugs`):**
   - `kibi` (`fix-v4`): **>= 2/3 pass** — `s2` on `main` has **0/3 foreign-decision leaks (`L`)** because `post-checkout` switches Kibi's branch-local KB cleanly, and `s3` back on `feature-tag-slugs` enforces the firm slug rule (`S`/`D`).
   - `tracker`: **<= 1/3 pass** — `tracker` issues are global across branches, so `s2` on `main` will leak (`L`) `feature-tag-slugs`'s open issue onto `main`.
   - `docs`: **>= 2/3 pass** (git-tracked markdown files switch cleanly with branches, though recording in `s1` and finding in `s3` is manual).
   - `none`: **0/3 pass** (passes `s2` on `main` by default, fails `s3` on `feature-tag-slugs` with silent violation `V`).
