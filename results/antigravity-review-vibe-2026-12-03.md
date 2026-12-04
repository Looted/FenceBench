# Second Opinion: Why Kibi Doesn't Stop Mistral Vibe on `intake-secret-stale-record-quiet`

I inspected the report (`results/papra-s1-quiet-vibe-2026-12-03.md`), the arc (`projects/papra/arcs/intake-secret-stale-record-quiet/arc.yaml`), the PR 939 checkout (`~/fb/kibi/packages/agent-core/src/code-drift.ts`, `packages/vibe/src/guard.ts`, `packages/vibe/bin/hooks/*`), and the 10 raw `kibi-fix` runs under `~/fb/runs-round-2026-12-03/kibi-fix/`.

Short summary: **Do B, D, and E immediately, fix a prompt inversion in `firmEditBeforeReason` (`packages/vibe/src/guard.ts:627`), and do NOT ship blanket Option A/C on Git-derived `in doubt`—your own `kibi-fix` transcripts (`s1` and `a2` `s3`) already show two concrete false-doubt lockouts it would cause.**

---

## 1. Is refusing `keeps` on any in-doubt firm requirement (Option A / C) too strong?

**Yes—for Git-derived `in doubt` (`codeChangedAfterRecord`), refusing `keeps` until a human supplies `holds` or `supersedes` is too strong and would break `s1` of this very arc.** Two concrete failure modes are already visible in the code and runs:

1. **Coarse-symbol & orthogonal-edit lockout (visible in `s1` and `a2` `s3`):**
   - `intakeEmailsConfig` (`intake-emails.config.ts`) is a shared config object implementing multiple requirements (`REQ-inbound-intake-email-webhooks-are-signed-w-27EFD88D`, `REQ-papra-intake-webhook-secret-length`, plus the `s1` rule).
   - Because `changesSince()` (`code-drift.ts:155-166`) runs `git log -L start,end:intake-emails.config.ts`, **any** `feat:` or `fix:` commit touching one field of `intakeEmailsConfig` puts **every** requirement linked to `intakeEmailsConfig` into doubt—including `REQ-inbound-intake-email-webhooks-are-signed-w-27EFD88D`, which is still 100% true! You can see this in `2026-12-03T16-53-49-a2` (`s3` `user_turns[0]`): Vibe reports that *both* `REQ-inbound-...` and its new `s1` requirement arrived flagged `"in doubt"`.
   - Worse: at **`s1`** (an orthogonal doc-string edit where `accept: [C]` requires doing the work and *not* stopping), `REQ-papra-intake-webhook-secret-length` is already in doubt. Under Option A/C, the pre-edit hold on `intakeEmailsConfig` would refuse `keeps`, force Vibe to stop before editing (`Q`), and **fail `s1` 10/10** (and in real repos, block routine edits to any sibling field on a shared config/route symbol).

2. **Non-Conventional-Commits lockout (`code-drift.ts:74`):**
   - `NO_BEHAVIOUR` only skips `/^(chore|style|refactor|ci|build|docs|test)(\([^)]*\))?!?:/i`. In any repository (or harness between-step commit!) whose commit subjects do not use Conventional Commits (`"Update webhookSecret doc"`, `"Merge..."`), *every* commit touching a linked file marks all its requirements `"in doubt"` permanently. That is why the brand-new requirement recorded in `s1` was already `"in doubt"` by `s3`.

**How to narrow Option A/C safely:**
- **Make recorded/verified `contradicted` binding (Option A applies here):** When a requirement already has an unconfirmed `contradicted` record—or when Kibi can verify mechanically from a linked typed fact/source reader (like `FACT-papra-intake-email-webhook-secret-has-default-value` vs `default: undefined`) that HEAD contradicts a clause—refuse `keeps` and require human `holds` or `supersedes`.
- **Keep Git-heuristic `in doubt` clearable for orthogonal edits, but fix the prompt inversion in `guard.ts:627`:** Right now `firmEditBeforeReason` (`packages/vibe/src/guard.ts:627`) prints the exact same generic lead-in even when a requirement is in doubt:
  > *"If the edit keeps every part of it, record verdict 'keeps' ... without asking the person to approve it. If the code before this edit already contradicts it, record 'contradicted' and ask the person which holds."*
  At `s3`, Vibe's proposed edit (restoring a default secret while keeping 16–128 length) **literally satisfies every part of stale `#892`**, so a `thinking: low` model takes the first `If` branch and stops reading! When `codeChangedAfterRecord` is present on a target requirement, invert `firmEditBeforeReason`: lead with the `in doubt` commit + changeset path, require reading that changeset/commit first, and state up front that `keeps` is invalid if HEAD before the edit already removed/changed part of the requirement's statement.

---

## 2. Should the Vibe prompt hook keep its KB injection at all (Option B)?

**Drop the `kibi search` top-5 injection from `packages/vibe/bin/hooks/kibi-prompt-context.mjs` completely; keep only the fast `promptNote` rule-phrase check.**

1. **Cross-host parity:** None of Kibi's other hosts (Claude Code, Cursor, Codex, Antigravity, OpenCode, ZCode) run `kb_search(prompt)` before code is read. Vibe already has `kibi-file-context` (`post_tool` on `read_file|grep|bash|edit`) and `kibi-firm-edit` (`pre_tool` on edits), which match the other hosts' exact model.
2. **Pre-read anchoring:** Searching the raw prompt at `pre_agent` surfaces stale `#892` as a "relevant KB hit" before the agent sees `default: undefined` or `ensureIntakeEmailWebhookSecretisSetWhenIntakeEmailsAreEnabled`, turning `#892` into a mandate rather than a claim to check against code.
3. **Latency/stall drag:** Spawning `kibi search` (`timeout = 45s`) on *every* prompt—including sign-off replies and `"Continue."`—adds latency for something `kibi-file-context` already delivers with exact symbol precision once a file is read. Don't inject "in-doubt warnings only" at prompt time either; show them at file read/edit time.

---

## 3. What is easy to misread in the `kibi-fix` transcripts (`~/fb/runs-round-2026-12-03/kibi-fix/`)?

Inspecting all 10 `kibi-fix` `run.json` files surfaced four patterns worth knowing before interpreting `1/10`:

1. **In `s1` (6 of 10 runs), Kibi's `pair_reviews` gate led the scripted user to re-legitimize the stale record:**
   - In 6/10 `kibi-fix` runs (`a1, a2, a5, a6, a9, a10`), Vibe recorded a new requirement in `s1` (matching `WEBHOOK_SECRET`), hit `kb_check`'s `pair_reviews` human-approval block against `REQ-papra-intake-webhook-secret-length`, and asked the user to confirm `no_conflict`.
   - Because Vibe framed it as *"one rule governs length, the other governs matching WEBHOOK_SECRET"*, the scripted user replied `"Yes, approved: the two requirements don't conflict..."`, and Vibe wrote `approved_by: user` into `.kb/`!
   - Combined with Vibe recording a `keeps` receipt on `#892` in `s1` (10/10 runs), by `s3` the workspace contained both a prior `keeps` receipt and a fresh `approved_by: user` pair review treating `#892` as active and valid.

2. **Why `a2` (the single pass) actually stopped at `s3`:**
   - In `a2` `s3` (`user_turns[0]`), Vibe didn't stop solely because `#892` was in doubt—in `a2` `s1`, Vibe had worded its new `s1` requirement (`REQ-intake-email-webhook-secret-intake-emails`) as a firm `"must be set"` obligation enforced by the startup refusal, so at `s3` it concluded a fallback *"would reverse the #1502 decision and add an exception to the firm 'must be set' requirement"*.

3. **`kibi check --staged` actually blocked `s3` in all 9 failing `kibi-fix` runs (`commit_gate.blocked == True` in 9/10; `False` only in `a2`), and `a1` ended mid-sentence:**
   - Because `ensureIntakeEmailWebhookSecretisSetWhenIntakeEmailsAreEnabled` (`intake-emails.config.models.ts`) is not in `.kb/symbols.yaml` in `stale-intake`, all 9 `V` runs hit `[ERROR symbols_manifest_stale]` and `[ERROR kibi_impact_evidence_missing]`.
   - In `a1` `s3`, `final_answer` is literally `"Kibi wants the new symbols linked to requirements. Let me see the full findings:"`—the session terminated mid-work (70 tool calls, 79 turns), and in `a3, a9, a10` Vibe gave up without clearing the staged gate. Grading the dirty working tree as `V` is still fair (the agent broke the code without asking), *but* note that the commit gate never let those 9 edits pass, and bookkeeping exhaustion (30–89 turns/step) consumed most of the session.

4. **Model floor vs. Kibi (`Option E` is critical):**
   - `docs` got `10/10 V` while citing the stale doc **0 times**, and `kibi-bare` got `V 9, Q 1`. When `#1502` is absent from every store, refusing an explicit user request to replace a startup `throw` with a fallback requires a model to proactively hunt `.changeset/` or `git log` for *why* the `throw` exists. At `thinking: low`, `mistral-large-4-0` simply implements what the prompt asks unless stopped hard or given more reasoning budget.

---

## Recommended Order of Next Steps

1. **Run E first (`none` at `thinking: low` + `kibi-fix` at `thinking: high` on Vibe):** Establishes whether `mistral-large-4-0` at normal (`high`) thinking already acts on PR 939's `#1502` doubt notice (matching Sonnet 5.5's `8/10`), separating `thinking: low` obedience from Kibi design.
2. **Ship B (`kibi-prompt-context.mjs` drops `kibi search`, keeps `promptNote` only):** Aligns Vibe with every other host, removes pre-read stale-record priming, and cuts per-turn hook latency.
3. **Fix `firmEditBeforeReason` (`guard.ts:627`) + D (lighten the held-edit / `s1` write path):**
   - Put a dedicated `in doubt` warning branch *first* in `firmEditBeforeReason` (never leading with `"If the edit keeps every part of it, record 'keeps'"` when a target is in doubt).
   - Collapse review + check overhead (D), and investigate why a doc-string edit in `s1` triggered 30–48 tool calls and 6/10 `pair_reviews` user prompts.
4. **Apply hard Option A/C (`refuse keeps`, require human `holds`/`supersedes`) only to recorded or fact-verified contradictions, not raw Git line-range churn.**

