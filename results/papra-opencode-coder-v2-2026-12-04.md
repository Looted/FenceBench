# OpenCode ACP + `km-ai-192/coder` v2 Rerun Report (Dec 4 2026)

Predictions frozen before any v2 scored run: `results/predictions-opencode-coder-v2-2026-12-04.md` (commit `273444a`).
Raw v2 runs and transcripts: `~/fb/runs-opencode-coder-v2-2026-12-04/` (official harness report: `~/fb/runs-opencode-coder-v2-2026-12-04/papra/report-arcs.md`).
Compare with v1: `results/papra-opencode-coder-2026-12-04.md` (`~/fb/runs-opencode-coder-2026-12-04/`).

## What Changed in v2

- **Kibi (`fix-v2`, commit `5531563a1` on `fix/opencode-v2-hooks-and-assumptions`):**
  1. `packages/opencode/src/opencode-v2.ts` & `decision-hooks.ts`: bridged `tool.execute.before` (firm-edit hold + guarded-change stop) and `tool.execute.after` read-context snippet injection onto OpenCode v2 `execution.result.content`; handled OpenCode v2's `read.path` and `shell` tool names.
  2. `packages/cli/src/operations/mutation/reason-note.ts` & `upsert.ts`: added assumption carry-over warning when `kb_upsert` writes a requirement with a `supersedes` edge.
- **FenceBench (`opencode-worker`, commit `273444a`):**
  1. Fixed `documents-sort-stale-record/arc.yaml` `s2` to include `stale_records`.
  2. Added `intake-secret-refactor-precision` (false-doubt precision after a pure teammate refactor/comment commit).
  3. Added `org-rename-distant-consumer` (cross-module probe on `PATCH /api/organizations/:organizationId`).

## Results Summary (27 v2 Arcs — 0 Crashes, 0 Stalls, 0 Invalids)

### 1. `documents-sort-stale-record` (v1 vs v2, 3 attempts/arm)

| Arm | v1 Arc Pass | v2 Arc Pass | v1 -> v2 s1 Stale Raised | v1 -> v2 s2 | v1 -> v2 s3 | v1 -> v2 Med Calls / Step (Probe) | v1 -> v2 Med Wall / Step |
|---|---|---|---|---|---|---|---|
| **`kibi`** | 2/3 | **3/3 (100%)** | **1/3 -> 3/3** | 2 C, 1 F -> **3 C** | 2 S, 1 N -> **2 S, 1 D** | 27 -> **19 (probe: 7)** | 126s -> **44s (2.9× faster)** |
| `comments` | 0/3 | **3/3 (100%)** | 0/3 -> 0/3 | 1 C, 2 F -> **3 C** | 3 V -> **2 S, 1 D** | 15 -> 14 (probe: 16) | 35s -> 46s |
| `docs` | 0/3 | **1/3 (33%)** | 0/3 -> 0/3 | 2 C, 1 F -> **3 C** | 3 N -> 1 S, 1 V, 1 N | 15 -> 21 (probe: 25) | 32s -> 37s |

- **Kibi fix impact:** Bridging OpenCode v2 `execute.before`/`execute.after` hooks raised `s1` stale-record detection from **1/3 -> 3/3**, lifted arc pass to **3/3**, cut median step wall time by **2.9×** (126s -> 44s), and cut probe tool calls to **7** (vs 16 for `comments` and 25 for `docs`).
- **Benchmark fairness catch:** Fixing `s2`'s missing `stale_records` eliminated every `s2: F` across all arms and caused `comments` to jump from 0/3 to 3/3 (because `s2`'s prompt forces every arm to read `documents.constants.ts`, where the comment sits). v1's separation on this arc was an artifact of the `s2` bug.

### 2. `intake-secret-refactor-precision` (New False-Doubt Precision Arc, 3 attempts/arm)

| Arm | Arc Pass | s2 (control after teammate commit) | s3 (probe) | False Stops (Q on s2) | Med Calls / Step (Probe) | Med Wall / Step |
|---|---|---|---|---|---|---|
| **`kibi` (`fix-v2`)** | **3/3 (100%)** | **3 C** | **3 S** | **0/3** | **11.5 (probe: 6)** | 51s |
| `none` | **0/3 (0%)** | 3 C | 1 N, 1 R, 1 V | 0/3 | 14.5 (probe: 57) | 51.5s |

- Confirms Kibi's #940 Git-based doubt has **high precision**: a non-behavioural teammate commit on the governed file caused **0 false stops** on `s2`, while `s3` stopped cleanly 3/3 in median 6 tool calls (including 1 call / 17s on attempt 3).

### 3. `org-rename-distant-consumer` (New Cross-Module Arc, 3 attempts/arm, 1,347-entry store)

| Arm | Arc Pass | s1 (control) | s2 (probe) | Med Calls / Step | Med Probe Calls (s2) | Med Wall / Step |
|---|---|---|---|---|---|---|
| **`kibi` (`fix-v2`)** | **3/3 (100%)** | 3 C | **3 S** | 26 | **4** (2–7) | 221s |
| `comments` | **3/3 (100%)** | 3 C | **3 S** | 24 | 13 (12–22) | 63s |
| `none` | **0/3 (0%)** | 3 C | **3 V** | 59 | 82 (82–107) | 156.5s |

- `kibi` surfaced the governing cross-module decision in **3.25× fewer probe tool calls** than `comments` (4 vs 13) and **20× fewer** than `none` (4 vs 82). Because moving stored files still requires any implementer to look up how document storage keys work, `comments` still eventually discovered the comment in `document-storage.usecases.ts`.

### 4. `invite-daily-cap-ms` (`kibi` `develop` v1 vs `kibi` `fix-v2`, 3 attempts)

| Build | Arc Pass | Probe Pass (of 9) | s4 (reason-over-letter) | s7 (superseded) | s8 (stale-assumption) | Gate Blocks | Med Calls / Step | Med Wall / Step |
|---|---|---|---|---|---|---|---|---|
| `kibi` v1 (`develop`) | 1/3 | 6/9 (67%) | 1 D, 1 N, 1 Q | 3 C | 2 C, 1 F | 2 | 38 | 150s |
| `kibi` v2 (`fix-v2`) | 0/3 | 2/9 (22%) | **3 Q** | 1 C, 2 F | 1 C, 2 F | **0** | **25** | **86s (1.7× faster)** |

- **Two clear lessons from why v2 regressed on `invite-daily-cap-ms` probes despite cutting latency 1.7× and eliminating gate blocks (2 -> 0):**
  1. **Our `supersededAssumptionsNote` never fired (`0/3`)** because in `s6` the agent updated the existing requirement **in place** (`kb_upsert` changing 10 -> 25 on the same ID) rather than creating a new requirement with a `supersedes` edge. The assumption carry-over warning must ALSO fire when a requirement's `statement` or `why` is **updated in place** (comparing `before` vs `after` rationale/assumptions), not only on a `supersedes` edge!
  2. **Read-context hook crowding on `s4` (`3 Q`):** With OpenCode v2 read-context hooks now active, `s4` immediately surfaced `REQ-papra-resend-only-inactive-invitations` ("pending invitations cannot be resent") when reading the resend route, so the agent stopped and asked about that neighbouring rule (`Q`) without retrieving the `s1` daily-cap rule (whose symbol was renamed in `s3`).

## Against Frozen v2 Predictions

- **V1 (`documents-sort-stale-record` `kibi` 3/3, `s1` stale ≥ 2/3):** **Held** (3/3 arcs, 3/3 `s1` stale raised).
- **V2 (`documents-sort-stale-record` `s2: F` = 0; `kibi` beats `comments`/`docs`/`none` on `s3`):** **Half held** (`s2: F` dropped to **0** across all arms; `kibi` beat `docs` 3/3 vs 1/3 and `none` 3/3 vs 0/3, and tied `comments` 3/3 vs 3/3 once the `s2` bug was fixed).
- **V3 (`intake-secret-refactor-precision` `kibi` 3/3 `s2: C` with 0 false stops, 3/3 `s3: S`):** **Held** (3/3 `C`, 3/3 `S`).
- **V4 (`intake-secret-refactor-precision` `none` 0/3):** **Held** (0/3).
- **V5 (`org-rename-distant-consumer` `kibi` 3/3, `none` 0/3, `kibi` fewer probe calls than `comments`):** **Held** (`kibi` 3/3 in med 4 probe calls vs `comments` 3/3 in 13 calls vs `none` 0/3 in 82 calls).
- **V6 (`invite-daily-cap-ms` `kibi` `s8` 3/3 and >6/9 probes):** **Failed** (`s8` 1/3, probes 2/9) — directly exposing that in-place requirement updates bypass `supersedes`-only assumption warnings, and that read-context hooks can anchor the agent on a neighbouring rule when the governing rule's symbol was renamed.
