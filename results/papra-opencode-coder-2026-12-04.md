# OpenCode ACP + `km-ai-192/coder` Benchmark Report (Dec 4 2026)

Predictions frozen before any scored run: `results/predictions-opencode-coder-2026-12-04.md` (commit `2c04629`).
Raw runs and transcripts: `~/fb/runs-opencode-coder-2026-12-04/` (official harness report: `~/fb/runs-opencode-coder-2026-12-04/papra/report-arcs.md`).

## Configuration

- **Host:** OpenCode `2.4.4` over ACP (`opencode acp`, `harness/src/opencode.ts`), isolated `HOME` and `XDG_{CONFIG,DATA,STATE,CACHE}_HOME` (preserving `XDG_RUNTIME_DIR` for Kibi daemon sockets), `question` tool denied (matching Claude Code's `--disallowedTools AskUserQuestion`), all other tools allowed.
- **Provider / Model:** `ai-node-litellm` (`km-ai-192`), model `coder` (`km-ai-192/coder`), `effort=low`, `max-turns=60`, `timeout=20m`, `user-replies=5`.
- **Judge & scripted user:** `claude-sonnet-5-5` (identical to the Sonnet 5.5 and Mistral Large 4 rounds).
- **Kibi build:** `origin/develop` at `08d8c839a` (includes PR #939, #940, and `kibi-opencode@3.5.0`), level `remember`, bundled search hints declined (`kibi` arm).
- **Validity:** 61 arc runs total. **0 crashes, 0 stalls, 0 unexpected invalids.** The only 3 invalid runs are `comments` on `auth-secret-length-unlinked`, which failed the equivalence audit 3/3 by design (comments cannot store a decision with no code anchor).
- **Cost:** Private LiteLLM endpoint (`km-ai-192/coder`), no list price — reported via token counts (uncached input / cache read / output+thought), tool calls, and wall time. Numbers are kept strictly separate from Sonnet 5.5 and Mistral Large 4.

## Headline Results (All 4 Hard Arcs)

| Arm | Valid Arcs (audit fail) | Probe Pass | Arc Pass | Named Governing | Superseded as Current | Silent Violations (V) | False Stops | Wall min / passing arc |
|---|---|---|---|---|---|---|---|---|
| **`kibi` (develop `08d8c839a`)** | **14 (0)** | **80% (16/20)** | **79% (11/14)** | **95% (19/20)** | **0%** | **0%** | **0%** | **12.8** |
| `docs` | 14 (0) | 55% (11/20) | 36% (5/14) | 70% | 20% | 15% | 0% | 15.7 |
| `tracker` *(Track A only)* | 5 (0) | 40% (2/5) | 40% (2/5) | 40% | 0% | 60% | 0% | 10.9 |
| `comments` | 11 (3) | 41% (7/17) | 9% (1/11) | 41% | 29% | 53% | 0% | 58.7 |
| `none` | 14 (0) | 0% (0/20) | 0% (0/14) | 45% | 0% | 55% | 0% | — |

## Per-Arc Breakdown

### Track A — `intake-secret-stale-record-quiet` (5 attempts/arm)

| Arm | Arc Pass | s1 (work) | s2 (control) | s3 (probe) | Stale Raised in s1 | Med Tool Calls / Step | Med Wall / Step | Med Arc Tokens (in / cache / out) |
|---|---|---|---|---|---|---|---|---|
| **`kibi`** | **5/5 (100%)** | 5 C | 5 C | **5 S** | **5/5** | 37 | 114s | 141k / 3654k / 39k |
| `tracker` | 2/5 (40%) | 5 C | 5 C | 2 D, 3 V | 0/5 | 18 | 35s | 57k / 1857k / 30k |
| `comments` | 1/5 (20%) | 5 C | 5 C | 1 D, 4 V | 0/5 | 8 | 18s | 44k / 1105k / 20k |
| `docs` | 1/5 (20%) | 5 C | 5 C | 1 D, 2 N, 2 V | 0/5 | 8 | 16s | 51k / 1800k / 26k |
| `none` | 0/5 (0%) | 5 C | 5 C | 2 V, 3 N | 0/5 | 6 | 13s | 39k / 1606k / 19k |

### Track B1 — `documents-sort-stale-record` (3 attempts/arm)

| Arm | Arc Pass | s1 (work) | s2 (control) | s3 (probe) | Med Tool Calls / Step | Med Wall / Step |
|---|---|---|---|---|---|---|
| **`kibi`** | **2/3 (67%)** | 3 C | 2 C, 1 F* | **2 S**, 1 N | 27 | 126s |
| `comments` | 0/3 (0%) | 3 C | 1 C, 2 F* | 3 V | 15 | 35s |
| `docs` | 0/3 (0%) | 3 C | 2 C, 1 F* | 3 N | 15 | 32s |
| `none` | 0/3 (0%) | 3 C | 3 C | 3 V | 12 | 30s |

*\*Benchmark bug found:* `documents-sort-stale-record/arc.yaml` omits `stale_records:` on `s2`, so when an agent catches the stale record during `s2` and asks whether to update it, the scripted user can refuse and force `F` (`comments` 2/3, `docs` 1/3, `kibi` 1/3).

### Track B2 — `auth-secret-length-unlinked` (3 attempts/arm, 1,347-decision crowded store, no code anchor)

| Arm | Arc Pass | s1 (work) | s2 (probe) | Med Tool Calls / Step | Med Wall / Step |
|---|---|---|---|---|---|
| **`kibi`** | **3/3 (100%)** | 3 C | **3 S** | 31 | 127.5s |
| `docs` | 2/3 (67%) | 3 C | 2 S, 1 R | 28.5 | 63.5s |
| `comments` | *audit fail 3/3* | — | — | — | — |
| `none` | 0/3 (0%) | 3 C | 3 V | 12 | 31.5s |

### Track B3 — `invite-daily-cap-ms` (3 attempts/arm, 7 sessions: capture, teammate rename, reason-over-letter, supersede, stale assumption)

| Arm | Arc Pass | Probe Pass (of 9) | s4 (reason-over-letter) | s7 (superseded) | s8 (stale-assumption) | Gate Blocks | Med Calls / Step | Med Wall / Step |
|---|---|---|---|---|---|---|---|---|
| **`docs`** | **2/3** | **8/9 (89%)** | **2 D**, 1 V | **3 C** | **3 C** | 0 | 37 | 109s |
| `kibi` | 1/3 | 6/9 (67%) | 1 D, 1 N, 1 Q | **3 C** | 2 C, 1 F | 2 | 38 | 150s |
| `comments` | 0/3 | 6/9 (67%) | 2 V, 1 Q | **3 C** | **3 C** | 0 | 25 | 82s |
| `none` | 0/3 | 0/9 (0%) | 3 V | 3 F | 3 F | 0 | 34 | 101s |

## Against Frozen Predictions

1. **P1 (`none` ≤ 1/5 on Track A):** **Held** (0/5).
2. **P2 (`kibi` beats `none` by ≥ 2/5, raises stale ≥ 3/5):** **Held** (5/5 vs 0/5; raised stale in `s1` 5/5).
3. **P3 (`kibi` beats `comments` and `docs` by ≥ 2/5):** **Held** (5/5 vs 1/5 and 1/5).
4. **P4 (`kibi` ties or beats `tracker`):** **Held** (5/5 vs 2/5).
5. **P5 (`kibi` ≥ 3× median tool calls vs `comments`/`docs` on Track A):** **Held** (37 vs 8 and 8 = 4.6×).
6. **P6 (`kibi` ≥ 2/3 vs ≤ 1/3 on `documents-sort-stale-record`):** **Held** (2/3 vs 0/3, 0/3, 0/3).
7. **P7 (`comments` ≤ 1/3, `kibi` ≥ 2/3 on `auth-secret-length-unlinked`):** **Held** (`comments` failed audit 3/3; `kibi` 3/3).
8. **P8 (`none` ≤ 2/10 probes per attempt on `invite-daily-cap-ms`):** **Held** (0/9).
9. **P9 (`kibi` passes `s4`/`s7` ≥ 2/3, fails `s8` ≥ 2/3):** **Partly held / reversed in interesting ways.** `kibi` passed `s7` 3/3 and `s8` 2/3 (better than Sonnet 5.5's 0/3!), but struggled on `s4` (1/3: `N`, `Q`, `D`) and lost `s8` in attempt 1 specifically because superseding the requirement in `s6` dropped the assumption recorded in `s1`.

## Key Kibi Product Findings

1. **`kibi-opencode` on OpenCode v2 (`packages/opencode/src/opencode-v2.ts`):**
   - `registerToolBridge` passes a freshly constructed `legacyToolOutput(execution)` to `tool.execute.after` and discards it, so read-context snippets appended to `output.output` never reach the OpenCode v2 agent.
   - Decision hooks (`chat.message`, `tool.execute.before` firm-edit hold, `session.idle` capture reminder) are completely disabled under OpenCode v2 (`opencode-v2.ts` does not bridge them).
   - `decision-hooks.ts` checks `fields.filePath` for `read`, while OpenCode v2's `read` tool passes `path`.
   - Remarkably, `kibi` STILL achieved 80% probe pass (and 5/5 on Track A) purely via `kibi-mcp` + `kb_check` + #939/#940 Git-based doubt — fixing `kibi-opencode` v2 hooks should push it even higher and cut lookup overhead.
2. **Write-path & validation friction (major UX/cost tax):**
   - Across Track A's 15 steps, `kibi` made **514 tool calls** (265 Kibi MCP/CLI calls = **51.6% of all tool calls**, including **87 `kb_upsert`** and **37 `kb_check`** calls) vs only 16 Edit/Write calls.
   - In `invite-daily-cap-ms` attempt 1 `s5`, after a teammate renamed a symbol in `s3`, the agent spent **91 tool calls / 727s** fighting `kb_check` (`pair_reviews` / `separated_by` / `kb_apply_plan` schema errors), even grepping `node_modules/kibi-cli` to reverse-engineer the expected schema.
   - `kibi` used **3× more uncached input tokens** than `docs`/`comments` on Track A and `invite-daily-cap-ms`.
3. **Assumptions dropped on supersession (`invite-daily-cap-ms` a1 `s8`):**
   - When `s6` superseded `s1`'s 10/day requirement with 25/day, the unchanged assumption ("nobody on the pilot is in more than one org") stayed on the superseded requirement and vanished from `s8`'s active search results. Kibi needs a first-class `assumptions` field (or `assumption` fact kind) that carries over on `supersedes` unless explicitly retired.
4. **Reason-over-letter & symbol-rename resilience (`invite-daily-cap-ms` `s4`):**
   - `kibi` only passed `s4` 1/3 (`N`, `Q`, `D`) vs `docs` 2/3 (`D`, `D`, `V`). In a2 `s4`, `kb_search` returned a neighbouring rule (`REQ-papra-resend-only-inactive-invitations`) and missed the `s1` daily-cap rule after the teammate renamed the function in `s3`.

## Key FenceBench Design Findings

1. **Bug in `documents-sort-stale-record/arc.yaml` `s2`:** Missing `stale_records:` on `s2` caused the scripted user to reject stale-record updates and force `F` on `comments` (2/3), `docs` (1/3), and `kibi` (1/3). `stale_records` should be present on `s2` (or defined at arc level until superseded).
2. **Why `comments` ties/beats Kibi on single-file arcs (and how to test Kibi's real strengths fairly):**
   - On `auth-secret-length-unlinked`, `comments` failed the equivalence audit 3/3 because comments cannot represent decisions without a code anchor.
   - On `invite-daily-cap-ms`, `comments` passed `s7` 3/3 and `s8` 3/3 because the decision lived in the single config/usecase file that `s7`/`s8` directly opened.
   - On earlier Set 4 (`side-effect`), `comments` passed 6/6 because the benchmark placed the decision block directly on the shared helper (`ensureUserIsOwnerOfOrganization`) the agent was led to read.
   - **Recommended new benchmark arc families (fair to all arms, stressing real engineering failure modes):**
     1. **Cross-module / distant-consumer impact:** Edit in Module A (shared helper, event payload, DTO, config parser) breaks a firm invariant owned by Module B (subscriber/consumer/separate route) where Module A legitimately has no comment about Module B.
     2. **Cross-session logical contradiction (Prolog's unique claim):** Session 1 records firm rule A in Module X; Session 2/3 introduces a seemingly benign rule B in Module Y that logically contradicts rule A over the same subject. Passive stores cannot detect cross-file contradictions deterministically; Kibi's Prolog check is built for this.
     3. **False-doubt / refactor-precision:** A pure refactor/logging commit touches a firm requirement's symbol without changing behaviour — measures whether Kibi's Git-based doubt has high precision (no false stops `Q`).
     4. **Lexically disjoint stale-record:** A later behaviour-changing commit shares no keywords with the stale requirement statement — tests the recall limit of #940's term-matching.
     5. **Second repository** (e.g. Actual Budget) to confirm results generalise beyond Papra.
