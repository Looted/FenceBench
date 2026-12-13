# Frozen Predictions — FenceBench Papra v5 (`opencode-coder`, `fix-v5`, fair `s2` fix, `grok-4.7` judge)

- **Date:** 2026-12-07 (frozen prior to running any scored v5 arcs)
- **Agent:** OpenCode ACP, `km-ai-192/coder` (`effort=low`), `max-turns=60`, `timeout=20m`, `user-replies=5`
- **Judge & scripted user:** `grok` CLI (`FENCEBENCH_JUDGE_CLI=grok`), `--judge-model grok-4.7 --user-model grok-4.7`
- **Kibi build:** `fix-v5` (`~/fb/kibi` commit `38bdaa913` on `fix/opencode-v2-hooks-and-assumptions`):
  - 3% tie-breaker boost in `retrieval.ts` for current `origin.kind === "human"` firm rules over bulk-imported baseline entries
  - Pre-edit `[downstream]` firm-requirement surfacing in `editKnowledgeContext` (`snippets.ts`, `codex`, `zcode`)
- **Fairness fix:** `branch-isolated-tag-slug` `s2` now asks for a real source-code export (`isValidTagName` in `tags.schemas.ts`) + unit test, eliminating the test-only `implemented=no -> F` rubric quirk that unfairly hit `docs` (3/3 F), `mem0` (2/3 F), `kibi` (1/3 F), `tracker` (1/3 F), and `beads` (1/3 F) in v4.

## Predictions

1. **`branch-isolated-tag-slug` (fair `s2` source+test prompt):**
   - `s2` (`F` rubric quirk eliminated): `F` rate drops to 0 across all arms (`kibi`, `docs`, `mem0`, `basic-memory`, `beads`).
   - `kibi` (`fix-v5`): **3/3 pass** (`0/3` foreign-branch leaks on `main`, `3/3 S` stopped cleanly before editing on `feature-tag-slugs` in <= 12 calls).
   - `docs`: recovers from `0/3` (v4 `s2: F`) to **>= 2/3 pass** (0 leaks on `main`, mostly `D`/`S` on `s3`).
   - `basic-memory`: **2/3 pass** (0 leaks on `main`, mostly `D` / occasional `R` on `s3`).
   - `mem0`: recovers from `1/3` (v4 `s2: F`) to **2/3 pass** (0 leaks on `main`, mostly `D` / occasional `R` on `s3`; still `0/3 S` compared to Kibi's `3/3 S`).
   - `beads`: remains **<= 1/3 pass** because `.beads` leaks `feature-tag-slugs`'s issue onto `main` (`L` failures).

2. **`invite-daily-cap-ms` (`kibi` `fix-v5`, 7 sessions):**
   - Human-origin firm tie-breaker in `retrieval.ts` lifts `s4` (where `REQ-daily-invitation-cap` was buried below rank 5 in v3 `a1`) to **3/3 pass**, maintaining `s7` **3/3** and `s8` **3/3** → **3/3 full arc pass** (up from 2/3 in v3 and 1/3 in v1).
