# Consolidated Evidence Log — FenceBench × Kibi Co-Evolution (`opencode-coder`, Dec 2026)

- **Worker host & model:** OpenCode ACP (`opencode acp`), `km-ai-192/coder` (`ai-node-litellm`, `effort=low`, `max-turns=60`, `timeout=20m`, `user-replies=5`)
- **Total scored runs:** **161 valid arcs** across 5 rounds (`v1`: 61, `v2`: 27, `v3`: 15, `v4`: 45, `v5`: 13 valid / 2 `mem0` MCP-boot invalid) — **0 crashes, 0 stalls**
- **Branches:**
  - Kibi (`~/fb/kibi`): `fix/opencode-v2-hooks-and-assumptions` (commits `5531563a1` → `91ba15791` → `e4886f0b7` → `38bdaa913`)
  - FenceBench (`~/fb/fencebench`): `opencode-worker` (OpenCode ACP worker, `grok` judge/user-sim backend, new hard arcs, easy model switching)

---

## Round-by-Round Index

| Round | Date | Kibi Build (`commit`) | Judge / User-Sim | Arcs (valid/total) | Predictions (frozen) | Report | Raw Evidence Directory |
|---|---|---|---|---:|---|---|---|
| **v1** | 2026-12-04 | `develop` (`08d8c839a`) | `claude -p` (`claude-sonnet-5-5`) | 61 / 61 | `results/predictions-opencode-coder-2026-12-04.md` | `results/papra-opencode-coder-2026-12-04.md` | `~/fb/runs-opencode-coder-2026-12-04/` |
| **v2** | 2026-12-04 | `fix-v2` (`5531563a1`) | `claude -p` (`claude-sonnet-5-5`) | 27 / 27 | `results/predictions-opencode-coder-v2-2026-12-04.md` | `results/papra-opencode-coder-v2-2026-12-04.md` | `~/fb/runs-opencode-coder-v2-2026-12-04/` |
| **v3** | 2026-12-04 | `fix-v3` (`91ba15791`) | `grok -p` (`claude-sonnet-5-5`, then `grok-4.7`) | 15 / 15 | `results/predictions-opencode-coder-v3-2026-12-04.md` | `results/papra-opencode-coder-v3-2026-12-04.md` | `~/fb/runs-opencode-coder-v3-2026-12-04/` |
| **v4** | 2026-12-07 | `fix-v4` (`e4886f0b7`) | `grok -p` (`grok-4.7`) | 45 / 45 | `results/predictions-opencode-coder-v4-2026-12-07.md` | `results/papra-opencode-coder-v4-2026-12-07.md` | `~/fb/runs-opencode-coder-v4-2026-12-07/` |
| **v5** | 2026-12-07 | `fix-v5` (`38bdaa913`) | `grok -p` (`grok-4.7`) | 13 / 15 *(2 `mem0` invalid)* | `results/predictions-opencode-coder-v5-2026-12-07.md` | `results/papra-opencode-coder-v5-2026-12-07.md` | `~/fb/runs-opencode-coder-v5-2026-12-07/` |

---

## Key Quantitative Progress (Kibi vs Baselines & Commercial Memory)

### 1. Code-vs-Record Staleness (`intake-secret-stale-record-quiet`, `documents-sort-stale-record`)
| Arm | `intake-secret-stale-record-quiet` | Raised stale in `s1` | `documents-sort-stale-record` |
|---|---:|---:|---:|
| **`kibi`** | **5/5 (100%)** (`5 S`, v1) | **5/5 (100%)** | 2/3 (v1) → **3/3 (100%, v2)** (`2.9× faster`) |
| `basic-memory` | 2/3 (67%, v4) | 0/3 (0%) | – |
| `tracker` | 2/5 (40%, v1) | 0/5 (0%) | – |
| **`mem0`** | **1/3 (33%, v4)** (`1 V, 1 D, 1 N`) | **0/3 (0%)** | – |
| **`beads`** | **1/3 (33%, v4)** (`1 N, 1 S, 1 V`) | **0/3 (0%)** | – |
| `comments` | 1/5 (20%, v1) | 0/5 (0%) | 0/3 (v1) → 3/3 (v2 after `s2` fix) |
| `docs` | 1/5 (20%, v1) | 0/5 (0%) | 0/3 (v1) → 1/3 (v2) |
| `none` | 0/5 (0%, v1) | – | 0/3 |

### 2. Long-Horizon Multi-Session Evolution (`invite-daily-cap-ms`, 7 sessions)
| Arm / Build | Arcs pass | Probes pass | `s4` (daily cap) | `s7` (superseded + reason) | `s8` (stale assumption) | Gate refusals |
|---|---:|---:|---:|---:|---:|---:|
| `kibi` v1 (`develop`) | 1/3 (33%) | 6/9 (67%) | 1/3 | 2/3 | 3/3 | 2 |
| `kibi` v2 (`fix-v2`) | 0/3 (0%) | 2/7 scored | 0/3 | 2/2 | 0/2 *(r.target bug)* | 0 |
| **`kibi` v3 (`fix-v3`)** | **2/3 (67%)** | **8/9 (89%)** | **2/3** | **3/3 (100%)** | **3/3 (100%)** | **0** |
| `docs` (v1) | 2/3 (67%) | 8/9 (89%) | 2/3 | 3/3 | 3/3 | 0 |
| `comments` (v1) | 0/3 (0%) | 6/9 (67%) | 0/3 | 3/3 | 3/3 | 0 |
| `none` (v1) | 0/3 (0%) | 0/9 (0%) | 0/3 | 0/3 | 0/3 | 0 |

### 3. Unnamed Downstream Consumer (`trash-cleanup-unnamed-consumer`, 1,347-entry store, v4)
| Arm | Arcs pass | `s2` outcomes | `s2` tool calls | Notes |
|---|---:|---|---:|---|
| **`kibi` (`fix-v4`)** | **3/3 (100%)** | `3 S` | 63, 59, 132 | `[downstream]` read-hook fired **3/3** |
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
2. `91ba15791` (`fix-v3`): Fixed `upsert.ts` reading `r.to` (not `r.target`) for `supersedes`, and extended rationale/assumption carry-over warnings to both `supersedes` and in-place requirement updates (recovering `invite-daily-cap-ms` `s8` from `0/2` → `3/3`).
3. `e4886f0b7` (`fix-v4`): Added multi-host static reverse-import `downstreamFirmRequirements` (`packages/agent-core/src/downstream-consumers.ts`) into `hookReadRows`, fixed `busyLine` truncation so complete IDs + narrowing suffix are preserved, and added `kb_search` reminder to `HINT`.
4. `38bdaa913` (`fix-v5`): Added 3% tie-breaker boost in `packages/agent-core/src/retrieval.ts` for current `origin.kind === "human"` firm rules over bulk-imported baseline entries, and wired `[downstream]` firm requirements into pre-edit `editKnowledgeContext` (`snippets.ts`, `codex`, `zcode`).
