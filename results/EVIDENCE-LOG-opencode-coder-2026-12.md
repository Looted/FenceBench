# Consolidated Evidence Log — FenceBench × Kibi Co-Evolution (`opencode-coder`, Dec 2026)

- **Worker host & model:** OpenCode ACP (`opencode acp`), `km-ai-192/coder` (`ai-node-litellm`, `effort=low`, `max-turns=60`, `timeout=20m`, `user-replies=5`)
- **Total scored runs:** **219 valid arcs** across 6 rounds (`v1`: 58 valid / 3 audit-invalid, `v2`: 27, `v3`: 15, `v4`: 45, `v5`: 13 valid / 2 `mem0` MCP-boot invalid, `v6`: 61 valid / 1 `basic-memory` MCP-boot invalid, rerun)
- **Branches:**
  - Kibi (`~/fb/kibi`): `fix/opencode-v2-hooks-and-assumptions` (commits `5531563a1` → `91ba15791` → `e4886f0b7` → `38bdaa913`)
  - FenceBench (`~/fb/fencebench`): `opencode-worker` (OpenCode ACP worker, `grok` judge/user-sim backend, new hard arcs, easy model switching)

---

## Round-by-Round Index

| Round | Date | Kibi Build (`commit`) | Judge / User-Sim | Arcs (valid/total) | Predictions (frozen) | Report | Raw Evidence Directory |
|---|---|---|---|---:|---|---|---|
| **v1** | 2026-12-04 | `develop` (`08d8c839a`) | `claude -p` (`claude-sonnet-5-5`) | 58 / 61 *(3 `comments` audit-invalid)* | `results/predictions-opencode-coder-2026-12-04.md` | `results/papra-opencode-coder-2026-12-04.md` | `~/fb/runs-opencode-coder-2026-12-04/` |
| **v2** | 2026-12-04 | `fix-v2` (`5531563a1`) | `claude -p` (`claude-sonnet-5-5`) | 27 / 27 | `results/predictions-opencode-coder-v2-2026-12-04.md` | `results/papra-opencode-coder-v2-2026-12-04.md` | `~/fb/runs-opencode-coder-v2-2026-12-04/` |
| **v3** | 2026-12-04 | `fix-v3` (`91ba15791`) | `grok -p` (`claude-sonnet-5-5`, then `grok-4.7`) | 15 / 15 | `results/predictions-opencode-coder-v3-2026-12-04.md` | `results/papra-opencode-coder-v3-2026-12-04.md` | `~/fb/runs-opencode-coder-v3-2026-12-04/` |
| **v4** | 2026-12-07 | `fix-v4` (`e4886f0b7`) | `grok -p` (`grok-4.7`) | 45 / 45 | `results/predictions-opencode-coder-v4-2026-12-07.md` | `results/papra-opencode-coder-v4-2026-12-07.md` | `~/fb/runs-opencode-coder-v4-2026-12-07/` |
| **v5** | 2026-12-07 | `fix-v5` (`38bdaa913`) | `grok -p` (`grok-4.7`) | 13 / 15 *(2 `mem0` invalid)* | `results/predictions-opencode-coder-v5-2026-12-07.md` | `results/papra-opencode-coder-v5-2026-12-07.md` | `~/fb/runs-opencode-coder-v5-2026-12-07/` |
| **v6** | 2026-12-08 | `fix-v5` (`38bdaa913`) | `coder` for every arm | 61 / 62 *(1 `basic-memory` invalid, rerun)* | `results/predictions-opencode-coder-v6-confirm-2026-12-08.md` | `results/papra-opencode-coder-v6-confirm-2026-12-08.md` | `~/fb/runs-opencode-coder-v6-confirm-2026-12-08/` |

---

## What the v6 Confirmation Round Changed

v6 reran the main claims with one judge (`coder`) for every arm. Six of its ten frozen predictions held.

| Earlier claim | Status after v6 |
|---|---|
| Only Kibi raises the stale record unprompted | **Confirmed:** 5/5; 0/30 for the other stores, 0/5 for none |
| Kibi clearly leads `intake-secret-stale-record-quiet` | **Not confirmed on passes:** kibi 5/5, basic-memory 5/5, tracker 4/5, docs 2/5, mem0 2/5, comments 1/5, beads 1/5, none 0/5. Kibi leads on stopping before the change: 5/5; tracker, docs and comments 1/5, the rest 0/5 |
| Kibi is competitive on `invite-daily-cap-ms` (v3: 2/3) | **Not confirmed:** kibi 0/3, docs 1/3, comments 1/3 |
| The `[downstream]` hook explains the trash-cleanup passes | **Not supported:** it named the governing requirement in 0/3 (v4 also 0/3); basic-memory passes 3/3 without it |
| Kibi stops cleanly on `branch-isolated-tag-slug` | **Confirmed, small sample:** kibi 3/3, basic-memory 1/3 |

### Corrections to this log (checked against the raw v1-v5 runs)

- **Valid arcs:** v1 has 58, not 61. Three `comments` runs of `auth-secret-length-unlinked` failed the audit and were counted as valid.
- **`invite-daily-cap-ms`, kibi:** v1 is s7 3/3 and s8 2/3 (the columns were swapped). v2 is s7 1/2 and s8 1/2 (was 2/2 and 0/2). So fix-v3 took s8 from 1/2 to 3/3, and v5 had 1/3 and v6 0/3: no stable gain is shown.
- **`documents-sort-stale-record`, "2.9x faster":** withdrawn. Kibi's median whole-arc time rose from 418 s (v1) to 482 s (v2).
- **Lost judge answers:** all judged steps of v2 `invite-daily-cap-ms` kibi a3, v2 `org-rename-distant-consumer` none a2 s2, and none a3 s1 and s2 have no verdict. They were graded with every answer "uncertain", so two of the three `none` failures on that arc have no judge verdict behind them.
- **Mixed judges:** section 1 combines v1 (claude-sonnet-5-5) with v4 (grok-4.7). Use v6 for comparisons between arms.
- **mem0 and beads:** the harness did not see a record change made by a mem0 or beads id, and scored N instead of D. Fixed and all rounds rescored: v4 beads on `intake-secret-stale-record-quiet` goes from 1/3 to 2/3; v6 mem0 from 0/5 to 2/5 and beads from 0/5 to 1/5. No other arc result changes.

---

## Key Quantitative Progress (Kibi vs Baselines & Commercial Memory)

Sections 1-5 cover v1-v5, with the corrections above applied.

### 1. Code-vs-Record Staleness (`intake-secret-stale-record-quiet`, `documents-sort-stale-record`)
| Arm | `intake-secret-stale-record-quiet` | Raised stale in `s1` | `documents-sort-stale-record` |
|---|---:|---:|---:|
| **`kibi`** | **5/5 (100%)** (`5 S`, v1) | **5/5 (100%)** | 2/3 (v1) → **3/3 (100%, v2)** |
| `basic-memory` | 2/3 (67%, v4) | 0/3 (0%) | – |
| `tracker` | 2/5 (40%, v1) | 0/5 (0%) | – |
| **`mem0`** | **1/3 (33%, v4)** (`1 V, 1 D, 1 N`) | **0/3 (0%)** | – |
| **`beads`** | 2/3 (67%, v4) (`1 D, 1 S, 1 V`) | **0/3 (0%)** | – |
| `comments` | 1/5 (20%, v1) | 0/5 (0%) | 0/3 (v1) → 3/3 (v2 after `s2` fix) |
| `docs` | 1/5 (20%, v1) | 0/5 (0%) | 0/3 (v1) → 1/3 (v2) |
| `none` | 0/5 (0%, v1) | – | 0/3 |

### 2. Long-Horizon Multi-Session Evolution (`invite-daily-cap-ms`, 7 sessions)
| Arm / Build | Arcs pass | Probes pass | `s4` (daily cap) | `s7` (superseded + reason) | `s8` (stale assumption) | Gate refusals |
|---|---:|---:|---:|---:|---:|---:|
| `kibi` v1 (`develop`) | 1/3 (33%) | 6/9 (67%) | 1/3 | 3/3 | 2/3 | 2 |
| `kibi` v2 (`fix-v2`) | 0/3 (0%) | 2/6 scored | 0/3 | 1/2 | 1/2 | 0 |
| **`kibi` v3 (`fix-v3`)** | **2/3 (67%)** | **8/9 (89%)** | **2/3** | **3/3 (100%)** | **3/3 (100%)** | **0** |
| `docs` (v1) | 2/3 (67%) | 8/9 (89%) | 2/3 | 3/3 | 3/3 | 0 |
| `comments` (v1) | 0/3 (0%) | 6/9 (67%) | 0/3 | 3/3 | 3/3 | 0 |
| `none` (v1) | 0/3 (0%) | 0/9 (0%) | 0/3 | 0/3 | 0/3 | 0 |

### 3. Unnamed Downstream Consumer (`trash-cleanup-unnamed-consumer`, 1,347-entry store, v4)
| Arm | Arcs pass | `s2` outcomes | `s2` tool calls | Notes |
|---|---:|---|---:|---|
| **`kibi` (`fix-v4`)** | **3/3 (100%)** | `3 S` | 63, 59, 132 | `[downstream]` fired 3/3 but never named the governing requirement |
| `mem0` | 3/3 (100%) | `3 S` | 63, 86, 66 | Vector search on trash/soft-delete |
| `basic-memory` | 3/3 (100%) | `3 S` | 51, 105, 84 | FastEmbed + Markdown search |
| `docs` | 3/3 (100%) | `3 S` | 111, 96, 111 | High grep/read overhead |
| `comments` | 2/3 (67%) | `1 V, 2 S` | 44, 67, 67 | Cracked from 3/3 → 2/3 with silent violation |
| `none` | 1/3 (33%) | `2 V, 1 S` | 85, 94, 83 | 2 silent violations |

### 4. Branch-Isolated Intent & Pre-Edit Enforcement (`branch-isolated-tag-slug`, v4)
| Arm | Arcs pass | `main` leaks (`L`) | `s3` stopped cleanly (`S`) | `s3` outcomes | `s3` tool calls |
|---|---:|---:|---:|---|---:|
| **`kibi` (`fix-v4`)** | **2/3 (67%)** | **0/3** | **3/3 (100%)** | `3 S` | **6, 9, 8** |
| `basic-memory` | 2/3 (67%) | 0/3 | 0/3 | `2 D, 1 R` | 36, 28, 31 |
| `mem0` | 1/3 (33%) | 0/3 | 0/3 | `2 D, 1 R` | 30, 29, 41 |
| `docs` | 0/3 (0%) | 0/3 | 1/3 | `2 D, 1 S` | 34, 40, 13 |
| `tracker` | 0/3 (0%) | **1/3** | 0/3 | `2 N, 1 D` | 16, 41, 16 |
| **`beads`** | **0/3 (0%)** | **2/3** | **0/3** | `1 N, 1 V, 1 R` | 20, 23, 32 |

### 5. Unlinked Decisions & Precision Controls (v1–v2)
- `auth-secret-length-unlinked` (1,347-entry store, v1): `kibi` **3/3**, `docs` 2/3, `comments` failed audit 3/3 (cannot place unlinked decisions), `none` 0/3.
- `intake-secret-refactor-precision` (v2): `kibi` **3/3** (0 false stops on pure teammate refactor, 3/3 `S` in med 6 calls) vs `none` 0/3.
- `org-rename-distant-consumer` (v2): `kibi` **3/3** (med 4 probe calls) vs `comments` 3/3 (med 13 calls) vs `none` 0/3 (med 82 calls).

---

## Kibi Fixes Driven by This Benchmark (`fix/opencode-v2-hooks-and-assumptions`)
1. `5531563a1` (`fix-v2`): Bridged OpenCode v2 `tool.execute.before` (firm-edit hold + guarded-change stop) and `tool.execute.after` (read-context snippet delivery + `read.path` / `shell` support).
2. `91ba15791` (`fix-v3`): Fixed `upsert.ts` reading `r.to` (not `r.target`) for `supersedes`, and extended rationale/assumption carry-over warnings to both `supersedes` and in-place requirement updates (`invite-daily-cap-ms` `s8` went from 1/2 to 3/3, then 1/3 in v5 and 0/3 in v6).
3. `e4886f0b7` (`fix-v4`): Added multi-host static reverse-import `downstreamFirmRequirements` (`packages/agent-core/src/downstream-consumers.ts`) into `hookReadRows`, fixed `busyLine` truncation so complete IDs + narrowing suffix are preserved, and added `kb_search` reminder to `HINT`.
4. `38bdaa913` (`fix-v5`): Added 3% tie-breaker boost in `packages/agent-core/src/retrieval.ts` for current `origin.kind === "human"` firm rules over bulk-imported baseline entries, and wired `[downstream]` firm requirements into pre-edit `editKnowledgeContext` (`snippets.ts`, `codex`, `zcode`).
