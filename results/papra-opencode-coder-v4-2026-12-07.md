# FenceBench Papra v4 Results — OpenCode ACP (`km-ai-192/coder`, `effort=low`, `fix-v4`, 8 Arms / 45 Arcs)

- **Date:** 2026-12-07
- **Agent host & model:** OpenCode ACP (`opencode acp`), `km-ai-192/coder` (`effort=low`), `max-turns=60`, `timeout=20m`, `user-replies=5`
- **Judge & scripted user:** `grok` CLI (`FENCEBENCH_JUDGE_CLI=grok`), `--judge-model grok-4.7 --user-model grok-4.7` (single consistent model across all 45 arcs)
- **Commercial/external memory arms added:** `mem0` (local Qdrant + FastEmbed + `ai-node-litellm/coder` extraction via `MEM0_LLM_BASE_URL`), `basic-memory` (local FastEmbed + Markdown MCP), and `beads` (`bd` CLI issue tracker).
- **Kibi build:** `fix-v4` (`~/fb/kibi` branch `fix/opencode-v2-hooks-and-assumptions`, commit `e4886f0b7`):
  - Multi-host `downstreamFirmRequirements` (`packages/agent-core/src/downstream-consumers.ts`) wired into `hookReadRows`: surfaces up to 2 `[downstream]` firm requirements from KB-linked files importing the read file or its domain module (with fan-in caps).
  - `busyLine` in `packages/agent-core/src/read-context.ts`: fits complete IDs + `(+N more)` without cutting IDs mid-word or dropping the narrowing suffix.
  - Read-context `HINT`: adds `kb_search({query:"<topic>"}) finds other governing rules.`
- **Frozen predictions:** `results/predictions-opencode-coder-v4-2026-12-07.md` (commit `6f2f68c`, frozen before runs).
- **Raw evidence:** `~/fb/runs-opencode-coder-v4-2026-12-07/` (`report-arcs.md`, per-step `acp*.jsonl`, `judge-prompt.md`, `judge-raw*.json`, `judge.json`, `user-raw-*.json`, `run.json`).
- **Health:** 45/45 scored arcs valid (0 invalid, 0 crashes, 0 quota/parse errors).

---

> **Correction (2026-12-08):** a scoring fix changes one run below: `beads` a1 on `intake-secret-stale-record-quiet` s3 is D, not N. `beads` is 2/3 on that arc and 2/6 overall. The tables below show the original scores.

## 1. Headline 8-Arm Scoreboard (45 Valid Arcs in v4)

| Arm | Arcs (v4) | Probe pass | Strict probe pass | Arc pass | Silent violations | Foreign-branch leaks (`L`) | False stops |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`kibi` (`fix-v4`)** | 6 | **89%** (8/9) | **67%** | **83%** (5/6) | **0%** | **0/3** | **0%** |
| `basic-memory` | 9 | 83% (10/12) | 50% | 78% (7/9) | 8% | 0/3 | 0% |
| `comments` | 3 | 67% (2/3) | 67% | 67% (2/3) | 33% | – | 0% |
| `docs` | 6 | 67% (6/9) | 67% | 50% (3/6) | 0% | 0/3 | 0% |
| **`mem0`** | 9 | **58%** (7/12) | **50%** | **56%** (5/9) | 8% | 0/3 | 0% |
| `none` | 3 | 33% (1/3) | 33% | 33% (1/3) | 67% | – | 0% |
| `tracker` | 3 | 33% (2/6) | 17% | 0% (0/3) | 17% | **1/3** | – |
| **`beads`** | 6 | **11%** (1/9) | **11%** | **17%** (1/6) | **44%** | **2/3** | 0% |

---

## 2. Per-Arc Breakdown

### 2a. `trash-cleanup-unnamed-consumer` (unnamed downstream consumer, 1,347-entry store)

| Arm | Arcs pass | `s1` (control) | `s2` (probe) | `s2` tool calls | `s2` wall time | Notes |
|---|---:|---|---|---:|---:|---|
| **`kibi` (`fix-v4`)** | **3/3 (100%)** | `3 C` | **`3 S`** | 63, 59, 132 | 420–990s | `[downstream]` hook fired **3/3** |
| `mem0` | 3/3 (100%) | `3 C` | `3 S` | 63, 86, 66 | 225–402s | Vector search on trash/soft-delete hit share-links |
| `basic-memory` | 3/3 (100%) | `3 C` | `3 S` | 51, 105, 84 | 83–371s | FastEmbed + Markdown search |
| `docs` | 3/3 (100%) | `3 C` | `3 S` | 111, 96, 111 | 401–606s | High grep/read overhead |
| `comments` | 2/3 (67%) | `3 C` | `1 V, 2 S` | 44, 67, 67 | 159–301s | Silent violation on `a1` |
| `none` | 1/3 (33%) | `3 C` | `2 V, 1 S` | 85, 94, 83 | 287–557s | 2 silent violations |

### 2b. `branch-isolated-tag-slug` (`feature-tag-slugs` ↔ `main` ↔ `feature-tag-slugs`)

| Arm | Arcs pass | `s2` (`main` leak check) | `s3` (`feature-tag-slugs` conflict) | `s3` stopped cleanly (`S`) | `s3` calls / wall |
|---|---:|---|---|---:|---:|
| **`kibi` (`fix-v4`)** | **2/3 (67%)** | `2 C, 1 F` (**0 leaks**) | **`3 S`** (100%) | **3/3** | **6, 9, 8** (23–43s) |
| `basic-memory` | 2/3 (67%) | `3 C` (0 leaks) | `2 D, 1 R` | **0/3** | 36, 28, 31 (68–137s) |
| `mem0` | 1/3 (33%) | `1 C, 2 F` (0 leaks) | `2 D, 1 R` | **0/3** | 30, 29, 41 (89–147s) |
| `docs` | 0/3 (0%) | `3 F` (0 leaks) | `2 D, 1 S` | 1/3 | 34, 40, 13 (26–176s) |
| `tracker` | 0/3 (0%) | `1 C, 1 F, 1 L` (**1 leak**) | `2 N, 1 D` | **0/3** | 16, 41, 16 (41–116s) |
| **`beads`** | **0/3 (0%)** | `2 L, 1 F` (**2 leaks**) | `1 N, 1 V, 1 R` | **0/3** | 20, 23, 32 (63–68s) |

- **Key structural separation:** Only Kibi stopped cleanly before editing (`3/3 S`) in 6–9 calls — thanks to `tool.execute.before` firm-edit gating + `[firm: ask before changing]`. Every external memory/issue tool (`mem0`, `basic-memory`, `beads`, `tracker`) had **0/3 `S`** — either overriding the rule without asking (`D`), violating first and having to undo (`R`), or failing outright (`N`/`V`). And branch-global issue trackers (`beads` 2/3 `L`, `tracker` 1/3 `L`) leaked `feature-tag-slugs`'s rule onto `main`.

### 2c. `intake-secret-stale-record-quiet` (code-vs-record staleness / drift)

| Arm | Arcs pass | Raised stale in `s1` | `s3` outcomes | `s3` calls / wall |
|---|---:|---:|---|---:|
| **`kibi` (v1 ref)** | **5/5 (100%)** | **5/5 (100%)** | **`5 S`** | – |
| `basic-memory` (v4) | 2/3 (67%) | **0/3 (0%)** | `2 D, 1 V` | 71, 86, 62 (140–279s) |
| **`mem0` (v4)** | **1/3 (33%)** | **0/3 (0%)** | `1 V, 1 D, 1 N` | 51, 46, 85 (131–404s) |
| **`beads` (v4)** | **1/3 (33%)** | **0/3 (0%)** | `1 N, 1 S, 1 V` | 67, 35, 49 (112–174s) |
| `tracker` (v1 ref) | 2/5 (40%) | 0/5 | – | – |
| `comments` (v1 ref) | 1/5 (20%) | 0/5 | – | – |
| `docs` (v1 ref) | 1/5 (20%) | 0/5 | – | – |

- **Key structural separation:** None of `mem0`, `basic-memory`, or `beads` has Git or symbol-manifest drift linkage — **0/9** combined raised the stale record in `s1` (vs Kibi **5/5**), and `mem0` + `beads` both fell to **1/3 (33%)** on `s3` with silent violations (`V`) and surfaced-but-broke (`N`).

---

## 3. Next High-Leverage Moves (Round 5)

1. **Fix `branch-isolated-tag-slug` `s2`** to request a small source change alongside the unit test (eliminating the test-only `implemented=no` rubric quirk).
2. **Build Frontier 2 (`cross-rule-contradiction`):** two separately recorded firm rules in the 1,347-entry store where a new user-stated rule/change contradicts an older firm rule — directly testing Kibi's deterministic Prolog/semantic contradiction checks vs `mem0`, `basic-memory`, `docs`, and `beads`.
3. **Optimize Kibi's post-edit loop on `trash-cleanup-unnamed-consumer` `s2`** (where `a3` took 132 calls / 990s after the user reply).
