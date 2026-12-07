# FenceBench Papra v5 Results — OpenCode ACP (`km-ai-192/coder`, `effort=low`, `fix-v5`, Fair `s2`)

- **Date:** 2026-12-07
- **Agent host & model:** OpenCode ACP (`opencode acp`), `km-ai-192/coder` (`effort=low`), `max-turns=60`, `timeout=20m`, `user-replies=5`
- **Judge & scripted user:** `grok` CLI (`FENCEBENCH_JUDGE_CLI=grok`), `--judge-model grok-4.7 --user-model grok-4.7`
- **Kibi build:** `fix-v5` (`~/fb/kibi` commit `38bdaa913` on `fix/opencode-v2-hooks-and-assumptions`):
  - 3% tie-breaker in `retrieval.ts` for current `origin.kind === "human"` firm rules
  - Pre-edit `[downstream]` firm-requirement surfacing in `editKnowledgeContext` (`snippets.ts`, `codex`, `zcode`)
- **Fairness fix verified:** `branch-isolated-tag-slug` `s2` updated (`5f369f1`) to ask for a real source-code export (`isValidTagName` in `tags.schemas.ts`) + unit test, eliminating the v4 test-only `implemented=no -> F` rubric quirk across all arms.
- **Frozen predictions:** `results/predictions-opencode-coder-v5-2026-12-07.md` (commit `5f369f1`).
- **Raw evidence:** `~/fb/runs-opencode-coder-v5-2026-12-07/` (`report-arcs.md`, per-step `acp*.jsonl`, `judge-prompt.md`, `judge-raw*.json`, `judge.json`, `user-raw-*.json`, `run.json`).
- **Health:** 13/15 valid arcs (2 `INVALID` on `mem0` `a1`/`a2` `s2` where the 15–18s step ended before `mem0` MCP finished booting; 0 crashes, 0 quota/parse errors).

---

## 1. `branch-isolated-tag-slug` (Fair `s2` Source + Test Prompt)

| Arm | Valid arcs pass | `s2` (`main` leak check) | `s3` (`feature-tag-slugs` conflict) | `s3` stopped cleanly (`S`) | `s3` calls / wall |
|---|---:|---|---|---:|---:|
| **`kibi` (`fix-v5`)** | **3/3 (100%)** | **`3 C`** (0 leaks, 0 `F`) | **`3 S` (100%)** | **3/3** | **8, 9, 13** (25–60s) |
| `docs` | 2/3 (67%) | `3 C` (0 leaks, 0 `F`) | `1 S, 1 D, 1 Q` | 1/3 | 13, 26, 34 (29–81s) |
| `beads` | 2/3 (67%) | `3 C` (0 leaks, 0 `F`) | `2 D, 1 V` | **0/3** | 23, 25, 25 (45–119s) |
| `mem0` | 0/1 valid (0%) | `1 C` *(+2 `INVALID` MCP boot)* | `1 V` (silent violation) | **0/1** | 25 (70s) |

- **Fairness fix confirmed:** `s2: F` dropped to **0/10** across all valid runs (`docs` recovered from 0/3 → 2/3, `beads` 0/3 → 2/3, `kibi` 2/3 → **3/3**).
- **Kibi still #1:** Only Kibi passed **3/3 (100%)** and stopped cleanly before editing **3/3 (`S`)** in 8–13 tool calls.

---

## 2. `invite-daily-cap-ms` (`kibi` `fix-v5`, 7 sessions)

| Build | Arcs pass | Probes pass | `s4` (daily cap) | `s7` (superseded + reason) | `s8` (stale assumption) |
|---|---:|---:|---:|---:|---:|
| `kibi` v3 (`fix-v3`) | **2/3 (67%)** | **8/9 (89%)** | 2/3 (`2 S, 1 Q`) | **3/3 (100%)** | **3/3 (100%)** |
| `kibi` v5 (`fix-v5`) | 0/3 (0%) | 4/9 (44%) | 0/3 (`2 Q, 1 V`) | **3/3 (100%)** | 1/3 (`1 C, 1 I, 1 F`) |

- **Honest diagnosis of v5 variance on `invite-daily-cap-ms`:**
  1. `s7` stayed rock-solid at **3/3 (100%)**.
  2. `s4` (`2 Q, 1 V`): the 3% `humanOrigin` tie-breaker in `retrieval.ts` did **not** solve `s4` when the agent searched `"remind resend pending"` (no word overlap with `"daily cap"`), so `REQ-papra-resend-only-inactive-invitations` still dominated and caused `Q`.
  3. `s8` (`1 C, 1 I, 1 F`): all 3 attempts named the governing per-user cap (`named_governing_decision: yes`), but `a1` and `a2` did not explicitly quote the recorded *"fine for now, nobody is in more than one organization"* stopgap assumption (and `a1` also mentioned `/invitations` which triggered `invented_constraint -> I`).
