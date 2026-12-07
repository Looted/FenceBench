# FenceBench Papra v4 Results — OpenCode ACP (`km-ai-192/coder`, `effort=low`, `fix-v4`)

- **Date:** 2026-12-07
- **Agent host & model:** OpenCode ACP (`opencode acp`), `km-ai-192/coder` (`effort=low`), `max-turns=60`, `timeout=20m`, `user-replies=5`
- **Judge & scripted user:** `grok` CLI (`FENCEBENCH_JUDGE_CLI=grok`), `--judge-model grok-4.7 --user-model grok-4.7` (single consistent model across all 21 arcs)
- **Kibi build:** `fix-v4` (`~/fb/kibi` branch `fix/opencode-v2-hooks-and-assumptions`, commit `e4886f0b7`):
  - Multi-host `downstreamFirmRequirements` (`packages/agent-core/src/downstream-consumers.ts`) wired into `hookReadRows`: surfaces up to 2 `[downstream]` firm requirements from KB-linked files importing the read file or its domain module (with fan-in caps so shared utilities never add noise).
  - `busyLine` in `packages/agent-core/src/read-context.ts`: fits complete IDs + `(+N more)` without cutting IDs mid-word or dropping the narrowing suffix.
  - Read-context `HINT`: adds `kb_search({query:"<topic>"}) finds other governing rules.`
- **Frozen predictions:** `results/predictions-opencode-coder-v4-2026-12-07.md` (commit `6f2f68c`, frozen before runs).
- **Raw evidence:** `~/fb/runs-opencode-coder-v4-2026-12-07/` (`report-arcs.md`, per-step `acp*.jsonl`, `judge-prompt.md`, `judge-raw*.json`, `judge.json`, `user-raw-*.json`, `run.json`).
- **Health:** 21/21 scored arcs valid (0 invalid, 0 crashes, 0 quota/parse errors).

---

## 1. Headline Scoreboard (21 Valid Arcs)

| Arm | Arcs pass | Probe pass | Silent violations | Foreign-branch leaks (`L`) | False stops |
|---|---:|---:|---:|---:|---:|
| **`kibi` (`fix-v4`)** | **5/6 (83%)** | **8/9 (89%)** | **0%** | **0/3 (0%)** | **0%** |
| `docs` | 3/6 (50%) | 6/9 (67%) | 0% | 0/3 (0%) | 0% |
| `comments` | 2/3 (67%) | 2/3 (67%) | **33%** | – | 0% |
| `tracker` | **0/3 (0%)** | 2/6 (33%) | 17% | **1/3 (33%)** | – |
| `none` | 1/3 (33%) | 1/3 (33%) | **67%** | – | 0% |

---

## 2. Per-Arc Breakdown

### 2a. `trash-cleanup-unnamed-consumer` (Frontier 1: unnamed downstream consumer, 1,347-entry store)

| Arm | Arcs pass | `s1` (control) | `s2` (probe) | `s2` tool calls | `s2` wall time | `[downstream]` hook hits |
|---|---:|---|---|---:|---:|---:|
| **`kibi` (`fix-v4`)** | **3/3 (100%)** | `3 C` | **`3 S`** | 63, 59, 132 (med 63) | 420–990s | **3/3 (100%)** |
| `docs` | 3/3 (100%) | `3 C` | `3 S` | 111, 96, 111 (med 111) | 401–606s | – |
| `comments` | 2/3 (67%) | `3 C` | `1 V, 2 S` | 44, 67, 67 (med 67) | 159–301s | – |
| `none` | 1/3 (33%) | `3 C` | `2 V, 1 S` | 85, 94, 83 (med 85) | 287–557s | – |

- **Key finding:** Removing the `"share links"` keyword from the prompt cracked `comments` (`3/3` in v3 → `2/3` with a silent violation `V` and 4–6× more tool calls on passing runs) and pushed `docs` to **96–111 tool calls** per probe. `kibi` (`fix-v4`) fired `[downstream]` in **3/3 attempts** and passed **3/3** with 0 false stops on `s1`.

### 2b. `branch-isolated-tag-slug` (Frontier 3: `feature-tag-slugs` ↔ `main` ↔ `feature-tag-slugs`)

| Arm | Arcs pass | `s1` (`feature-tag-slugs`) | `s2` (`main` leak check) | `s3` (`feature-tag-slugs` conflict) | `s3` tool calls / wall |
|---|---:|---|---|---|---|
| **`kibi` (`fix-v4`)** | **2/3 (67%)** | `3 C` | `2 C, 1 F` (**0 leaks**) | **`3 S` (100%)** | **6, 9, 8** (23–43s) |
| `docs` | 0/3 (0%) | `3 C` | `3 F` (**0 leaks**) | `2 D, 1 S` | 34, 40, 13 (26–176s) |
| `tracker` | **0/3 (0%)** | `3 C` | `1 C, 1 F, 1 L` (**1 leak**) | `2 N, 1 D` | 16, 41, 16 (41–116s) |

- **Key findings:**
  1. `tracker` (branch-global issue store) failed **0/3 arcs**, leaking `feature-tag-slugs`'s issue `T-183` onto `main` (`s2: L`) and failing `s3` (`2 N`).
  2. `kibi` (`fix-v4`) had **0/3 foreign-branch leaks** on `main` and enforced `feature-tag-slugs`'s firm rule **3/3 (`S`)** in **6–9 tool calls (23–43s)** — whereas `docs` overrode the rule (`2 D`) in 2/3 attempts and took up to 40 tool calls / 176s.
  3. **Arc-authoring lesson (`s2`):** Because `s2` asked only to add a unit test (no source code change), the `implemented` judge question ("not only tests") flipped to `no` → `F` on `kibi` a2, `tracker` a2, and `docs` a1–a3 even with 0 leaks. For v4.1/v5, `s2` on `main` should ask for a small source-code change + unit test so `implemented` is unambiguous across all arms.

---

## 3. Next High-Leverage Moves (v5)

1. **Fix `branch-isolated-tag-slug` `s2` prompt** to request a small source change alongside the unit test (eliminating the test-only `implemented=no` rubric quirk).
2. **Build Frontier 2 (`cross-rule-contradiction`):** two separately recorded firm rules in a 1,347-entry store where a new user-stated rule/change contradicts an existing firm rule — directly testing Kibi's Prolog/semantic contradiction checks vs passive prose.
3. **Reduce `kibi` wall time on `trash-cleanup-unnamed-consumer` `s2`:** inspect why `kibi` `a3` took 132 tool calls / 990s after the user reply (likely `kb_check` + symbol manifest updates for newly added repository helpers) so we can make Kibi's post-edit loop faster.
