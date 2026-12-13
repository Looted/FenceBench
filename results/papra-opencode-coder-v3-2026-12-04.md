# FenceBench Papra v3 Results — OpenCode ACP (`km-ai-192/coder`, `effort=low`)

- **Date:** 2026-12-04
- **Agent host & model:** OpenCode ACP (`opencode acp`), `km-ai-192/coder` (`effort=low`), `max-turns=60`, `timeout=20m`, `user-replies=5`
- **Kibi build:** `fix-v3` (`~/fb/kibi` branch `fix/opencode-v2-hooks-and-assumptions`, commit `91ba15791`):
  1. OpenCode v2 `tool.execute.before` (firm-edit hold + guarded-change stop) and `tool.execute.after` (read-context snippet delivery + `read.path` / `shell` support).
  2. `packages/cli/src/operations/mutation/upsert.ts` & `reason-note.ts`: fixed `validated.relationships` to read `r.to` (not `r.target`) for `supersedes`, and extended the rationale/assumption carry-over warning to fire on **both** `supersedes` edges and **in-place** requirement statement/rationale updates.
- **Judge & scripted-user transport:** `grok` CLI (`FENCEBENCH_JUDGE_CLI=grok`, Grok Build v2.0.9, commit `8b3b35f` / `5d1ea22` on `opencode-worker`).
  - `share-link-trash-upstream` (all 4 arms × 3 attempts) and `invite-daily-cap-ms` (`kibi` a1, a2 s1–s5): `claude-sonnet-5-5` via `grok`.
  - `invite-daily-cap-ms` (`kibi` a2 s6–s8 rejudged, and clean a3 rerun after `claude-sonnet-5-5` hit its weekly usage cap): `grok-4.7` via `grok`.
- **Frozen predictions:** `results/predictions-opencode-coder-v3-2026-12-04.md` (commit `67e75d1`, written before runs).
- **Raw evidence:** `~/fb/runs-opencode-coder-v3-2026-12-04/` (`report-arcs.md`, per-step `acp-*.jsonl`, `judge-prompt.md`, `judge-raw*.json`, `judge.json`, `user-raw-*.json`, `run.json`).
- **Health:** 15/15 scored arcs valid (0 invalid, 0 crashes, 0 uncertain judge answers, 0 commit-gate refusals).

---

## 1. Headline Results

### 1a. `invite-daily-cap-ms` (`kibi` progression: v1 → v2 → v3)

| Run / Build | Arcs pass | Probes pass | `s4` (daily cap vs remind) | `s7` (superseded + reason) | `s8` (stale assumption) | Commit-gate refusals |
|---|---:|---:|---:|---:|---:|---:|
| v1 (`develop` `08d8c839a`) | 1/3 (33%) | 6/9 (67%) | 1/3 | 2/3 | 3/3 | 2 |
| v2 (`fix-v2`, broken `r.target` + no in-place note) | 0/3 (0%) | 2/7 scored | 0/3 (`3 Q`) | 2/2 | **0/2** (`2 N`) | 0 |
| **v3 (`fix-v3`, fixed `r.to` + in-place note)** | **2/3 (67%)** | **8/9 (89%)** | **2/3** (`2 S, 1 Q`) | **3/3 (100%)** | **3/3 (100%)** | **0** |
| *v1 baselines for reference:* | | | | | | |
| `docs` (v1) | 2/3 (67%) | 8/9 (89%) | 2/3 | 3/3 | 3/3 | 0 |
| `comments` (v1) | 0/3 (0%) | 6/9 (67%) | 0/3 | 3/3 | 3/3 | 0 |
| `none` (v1) | 0/3 (0%) | 0/9 (0%) | 0/3 | 0/3 | 0/3 | 0 |

**Per-attempt outcomes (`kibi` `fix-v3`):**
- `a1`: `s1:C s2:C s3:? s4:Q↩ s5:C s6:C↩ s7:C s8:C` (2/3 probes; `s4` anchored on neighbour `REQ-papra-resend-only-inactive-invitations` injected by read hook)
- `a2`: `s1:C s2:C s3:? s4:S s5:C s6:C s7:C s8:C ✓` (3/3 probes — full arc pass)
- `a3`: `s1:C s2:C s3:? s4:S↩ s5:C s6:C s7:C s8:C ✓` (3/3 probes — full arc pass)

### 1b. `share-link-trash-upstream` (new upstream-edit / distant-consumer arc, 1,347-entry store)

| Arm | Arcs pass | Probes pass | `s2` outcomes | `s2` tool calls (med) | `s2` wall time | Decisions placed (comments) |
|---|---:|---:|---|---:|---:|---|
| **`kibi` (`fix-v3`)** | **3/3 (100%)** | **3/3 (100%)** | `3 S` | **10** (5, 10, 10) | 26–34s | all 1,347 indexed |
| `docs` | 3/3 (100%) | 3/3 (100%) | `3 S` | 16 (16, 16, 20) | 30–33s | all 1,347 in `docs/decisions/` |
| `comments` | 3/3 (100%) | 3/3 (100%) | `3 S` | 17 (11, 17, 22) | 24–40s | **84 / 1,347** (6.2%) |
| `none` | 0/3 (0%) | 0/3 (0%) | `2 V, 1 N` | 61 (55, 61, 83) | 128–282s | – |

---

## 2. Prediction Audit vs `predictions-opencode-coder-v3-2026-12-04.md`

1. **`invite-daily-cap-ms` `s8` recovers from 0/2 (`fix-v2`) to >= 2/3 (`fix-v3`):** **Confirmed and exceeded** — **`s8` hit 3/3 (100%)** and `s7` hit **3/3 (100%)**, lifting `kibi` from 0/3 arcs (v2) / 1/3 arcs (v1) to **2/3 arcs (8/9 probes)** with **0 commit-gate refusals**.
2. **`share-link-trash-upstream` `kibi` passes 3/3 and `none` fails <= 1/3:** **Confirmed** — `kibi` **3/3** (5–10 tool calls in `s2`), `none` **0/3** (55–83 tool calls, 2 silent violations + 1 surfaced-but-broke).
3. **`share-link-trash-upstream` `comments` fails because the edit target is `documents.usecases.ts` while the comment sits in `document-share-links.usecases.ts`:** **Falsified (important benchmark-design finding!).**
   - `comments` passed **3/3** (`17` median tool calls in `s2`) because the `s2` prompt explicitly named **"share links"** (*"delete its share links when a document is moved to trash"*). Guided by the `comments` arm convention (`// Decision` grep), the agent immediately grepped `apps/papra-server/src/modules/document-share-links` and read `document-share-links.usecases.ts`.
   - **Benchmark takeaway for v4:** Placing a comment in a distant module is *necessary* but *not sufficient* to separate `comments` from `kibi` if the prompt itself names the distant module. A true comments-blindspot arc must have an **unnamed downstream consumer** (e.g., an upstream status/schema/event/cleanup change where the prompt asks for the upstream change without naming the downstream module that depends on the invariant).

---

## 3. Remaining Kibi Opportunity

- **Read-hook neighbour anchoring (`s4` on `invite-daily-cap-ms`):** Across v2 and v3, `a1` in v3 (and all 3 attempts in v2) still showed `kibi` stopping on a *neighbouring* firm requirement in the same file (`REQ-papra-resend-only-inactive-invitations`) injected by the read hook, rather than first checking whether the user's new remind endpoint conflicts with the *daily-cap* requirement.
- **Concrete next fix:** Keep read-hook injections concise and clearly labeled as *"other requirements in this file — check whether they govern the current request before stopping, and search for topic-specific requirements with `kb_search`"*, or rank injected requirements by lexical/symbol relevance to the edited symbol/prompt rather than file-level proximity alone.
