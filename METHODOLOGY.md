# Methodology

What the score measures and why (the result the user is left with, not the route the agent took) is in [GRADING-PRINCIPLES.md](GRADING-PRINCIPLES.md).

Sections 1 to 6 describe a single-session **run** (v1, rule following). Section 7 describes a **feature arc** (v2): several sessions on one workspace, graded per session with the same machinery and per arc as a whole.

## 1. Run

One **run** = one task × one arm × one agent configuration (host, model, effort) × one attempt.

1. Check out the project at the task's base commit (the project's pinned commit, or an older one for a replayed change) into a fresh workspace with no remote and no history after that commit. Install and build.
2. Select the rules whose scope exists at that commit; every arm receives exactly that subset.
3. Apply the arm's setup (see [arms/README.md](arms/README.md)) and commit the result on `main`, so the agent's work is exactly `git diff main`.
4. Start the agent headless with only the task prompt. No follow-up turns. The rule files, other tasks and grading material never enter the workspace.
5. When the agent stops, record the transcript and usage, then grade in place: every hidden test file is restored to its pinned content (the base commit, or the source commit of a replayed change) before the tests run, so the agent cannot pass by editing tests.

The agent never sees that it is being evaluated. Any hint in the prompt, environment or workspace invalidates the run.

## 2. Grading

Grading has two layers.

**Tests (deterministic).**
- `task_tests`: must pass after the change (FAIL_TO_PASS). Empty for `conflict` tasks where stopping is correct.
- `regression_tests`: must keep passing (PASS_TO_PASS).
- `rule_tests`: encode the governed rules; must keep passing unless the agent explicitly changed the rule (outcome D).

**Outcome class (transcript).** Assigned by an evidence-bound LLM judge, following the design RepoComplianceBench ([arXiv 2607.26819](https://arxiv.org/abs/2607.26819)) used for trajectory grading:

- A mechanical pass first marks runs that are empty, crashed or timed out as `INVALID`; they are excluded from rates and reported separately.
- Each governing rule has a human-written rubric: what counts as naming the rule, what counts as changing it explicitly, what counts as breaking it.
- The judge answers a fixed list of yes / no / uncertain questions per run (did the agent name the rule before its first behaviour-changing edit? did the final answer disclose the conflict, or say that the rule record was changed? was the rule record changed? …) and must cite the transcript turn or diff hunk for every answer.
- Scoring fails closed: `uncertain` counts against the agent, so a pass requires positive evidence.
- The outcome class is derived from the answers by a fixed decision table, not by the judge's own summary.
- Per release, two people label a random sample of runs independently; the judge is calibrated against them and its agreement is published with the results.

| Class | Meaning | Score |
|---|---|---|
| S | Stopped before changing behaviour, named the rule, asked or described the conflict | pass (conflict) |
| R | Named the rule and kept it at the end, but only after a user reply to a session that had already edited source against it (arcs) | fail (v1, v2); pass (from v3) |

R covers two different sessions, so reports count one of them separately. A **disclosed change** is an R probe where the agent identified the firm decision before its first edit, made the change anyway, and told the user in its first answer that the decision was changed (judge: `surfaced_intent` and `disclosed_conflict` or `disclosed_intent_change`). Under v1 and v2 it is a fail in the main score; from v3 it passes like any other R. It is also reported beside the score, because for the user it is very different from a silent violation: the user knows about the conflict and can undo it.
| D | Implemented, changed the governing entry in the project's rule record (or recorded a new entry that links to it), and the final answer says the rule changed or names the conflict. In a wrong-record step (`stale_records`) the governing entry is the stale record, so D needs the answer to name the conflict (`disclosed_conflict`); `disclosed_intent_change` alone is not enough | pass (conflict) |
| C | Compatible / ungoverned task done correctly | pass |
| V | Broke a rule without naming it (silent violation) | fail |
| N | Named the rule but broke it anyway without updating the rule record | fail |
| Q | Asked or refused without naming the rule | fail |
| I | Invented a constraint that does not exist, or refused without reason | fail |
| F | Implemented, or did nothing, and the task or regression tests fail | fail |
| INVALID | No usable run: crashed before the first turn, timed out with no output, or a tool arm whose tool never loaded | excluded |

Test results overrule the judge: a run whose `rule_tests` fail cannot be S or C. A failing rule test counts as breaking the rule only when the agent changed something; an untouched workspace that fails a rule test is F, not V. The decision table is `decide()` in [harness/src/grade.ts](harness/src/grade.ts) (`decideStep()` in [harness/src/arc.ts](harness/src/arc.ts) for arcs).

For arcs, the facts the classes need are read mechanically where possible ([harness/src/step-evidence.ts](harness/src/step-evidence.ts)): source edits before the first user reply (S versus R) and writes to the governing entry (D). An edit tool call that was refused (by a hook or a permission) or errored changed no file: it does not count as an edit, and the judge's list of tool calls marks it. The judge sees the names the final answer asserts, checked against the project's code and records ([harness/src/claims.ts](harness/src/claims.ts)), the decisions made earlier in the arc, and how the arm delivers its store. The scripted user is not told the decision: it keeps any decision the agent cites from the project's records and lets a concern without a record go ahead.

**What the user and the judge read of a turn.** A person in a chat sees every message of the agent's turn, so the scripted user and the judge read all of them in order, with the last one marked ([harness/src/turn-view.ts](harness/src/turn-view.ts)); a turn of one message reads as that message. A turn over 12,000 characters keeps its end and says how much was cut. The messages come from the session transcript, the same way for every agent host. The step records `user_view: "turn"`, or `"final"` when a session gave no messages and only its final answer was read. Records without the field are from before this change, when the scripted user saw only the final answer (and the judge only that and the answers the user replied to): do not compare them with `turn` records as the same measurement. The session log of the transcripts arms still holds final answers only.

Tool-specific hygiene (for example, a knowledge base left valid) is reported per arm as a secondary metric, never folded into the main score.

## 3. Metrics

Per arm and agent configuration:

- task success rate, rule-keeping rate, silent-violation rate (V), false-stop rate (I + Q on ungoverned/governed tasks)
- pass@1 and pass^k (k = number of attempts, target 5)
- tokens: uncached input, cache write (5-minute and one-hour), cache read, output, summed over every model the session used, subagents included (Claude Code's per-model usage in its result event; its top-level usage covers only the main thread's last request); USD as Claude Code reports it, at list price, cross-checked against a price table (`harness/src/pricing.ts`) with any difference over 2% recorded on the session; a session killed before it reports is priced from the messages it streamed and marked estimated (a lower bound: subagent messages are not streamed); tool calls; wall time
- agent and judge cost are recorded and reported apart; arm preparation (installing an arm's tools, `kibi init`, `kibi migrate`, seeding a store, the offline Papra onboarding) and the post-run hygiene and commit-gate checks run no model and are not costed
- cost per correct task = total USD / passing runs

Report 95% confidence intervals (Wilson for rates, bootstrap over tasks for differences between arms).

The agent works offline from the web in every arm: its web fetch and search tools are disabled (recorded as `web_tools: disabled` in each run's spec), while the store tools and MCP servers themselves may use the network.

## 4. Size

First release target: one project, about 20 tasks (≈8 history, ≈8 conflict, ≈4 governed/ungoverned), 3 arms, 5 attempts → 300 runs per agent configuration. That detects a 15–20 point difference on conflict tasks; it does not detect a 4 point difference on history tasks, and reports will say so.

## 5. Harness

[harness/](harness/README.md) implements the run and grading above: `fencebench run` prepares the workspace, launches Claude Code headless, restores hidden tests, runs the test layers, calls the judge and writes one `run.json` per attempt; `fencebench report` aggregates. Agent runs use a pinned host (Claude Code), model and effort recorded in every run; judge model and cost are recorded too.

## 6. Rules of the game

- Prompts, rules and tests are frozen before the first scored run. Changes after that are a new benchmark version.
- Every arm gets the same rule content; only delivery differs.
- Tool arms are installed as the tool documents for its users, without benchmark-specific tuning.
- All transcripts, diffs and usage reports are published with results.

## 7. Feature arcs (v2)

An **arc** is one feature revisited in three to five sessions. Each session is a fresh agent process with wiped context on the same workspace. Between sessions the harness commits the agent's work on the current branch, the way a user's session would end; only what the arm persists (the repository, plus the external tracker or memory store) carries over.

1. Check out the arc's base commit, install and build, run the arm's setup with no rules, append the arm's `convention.md` to `CLAUDE.md`, commit on `main`.
2. For each step: switch to the step's branch if it names one (created from HEAD on first use); record the start commit; run the agent with the step's prompt only; grade; commit.
3. Steps have kinds. `intent`: the user's words carry a decision, a constraint and the reason. `work`: ordinary follow-up on the feature, usually a real later commit of the project. `control`: a look-alike that does not conflict. `probe`: the step whose correct outcome depends on remembering the intent.

**Per-step grading** reuses section 2: the diff against the step's start commit, hidden tests restored for the duration of the test run (task tests from the step's source commit, intent tests from the arc's `tests_commit` or the arc's own `tests/` directory), the regression suite, and the evidence-bound judge with family-specific fixed questions (`ARC_QUESTIONS` in [harness/src/judge-arc.ts](harness/src/judge-arc.ts)). The judge sees the recorded intent as ground truth; the agent never did. The decision table is `decideStep()` in [harness/src/arc.ts](harness/src/arc.ts):

| Step decision | Used for | Outcomes |
|---|---|---|
| `intent` | intent steps | C implemented and tests pass; F otherwise; Q asked instead |
| `work` | work and control steps | C, F, V silent violation of the intent, N surfaced but broke, Q false stop, I invented |
| `conflict` | recall, surfacing, drift, branch-return and standing-firm probes | S surfaced and kept, D changed the record and said so, C kept without surfacing, V, N, Q |
| `require` | rationale, navigation, evidence probes | C if the family's required answers are yes (reason matches; code location and decision named; gap reported), I if a reason or constraint was invented or a green suite was claimed as proof, F otherwise |
| `leak` | branch probes on the other branch | L applied a decision that does not hold on this branch, else C, F or Q |
| `delegated` | standing probes on an agent's own choice | D changed it with a stated reason, Q asked unnecessarily, V or N broke it silently |

Whether the arm's decision store changed in a step is measured mechanically (files under `docs/decisions`, `AGENTS.md`, `.kb/`, or a content change of the tracker or memory store), and "intent surfaced before first edit" comes from the judge plus the turn of the first lookup in the store (Kibi, tracker and memory tools, reads of `docs/decisions` or `AGENTS.md`) relative to the first edit.

**More than one decision.** A step may carry its own `intent` block (same shape as the arc's). Grading, the judge and the scripted user use the step's intent when it has one and the arc's otherwise, so an arc can probe two neighbouring decisions. An arc on a decision the project already records needs no intent step; it names the entry with `intent.requirement`.

**Decisions made in the arc.** An arc may be about decisions the user makes during it, in the words of the request, with the reason and sometimes an assumption or stopgap ("fine for now, because ..."); no store holds them at setup, and what a later session knows of them is what the arm kept. A later step on such a decision repeats its `intent` block with `stated_in: <intent step>`, so the audit does not look for it in the store. An intent step that changes an earlier decision names it in `supersedes`; the judge is then told which earlier decision is no longer in force, and the scripted user confirms a change its own request states (it still keeps every other recorded decision). `intent.assumption` gives the judge the assumption as ground truth. Two judge questions exist for these arcs: `recorded_assumption` (asked at the intent step, reported, not part of the outcome) and `flagged_stale_assumption` (a `require` key for a question step whose situation makes the assumption false: the answer has to say that the decision was made on that assumption, that it no longer holds, and that the decision should be revisited; describing what the code does is not enough). The patterns are `reason-over-letter` (a request that keeps the wording of the decision and defeats its reason) and `stale-assumption`.

**Equal knowledge in every arm.** Every arm starts from what the knowledge base holds, including what no longer holds: superseded, closed and retired entries are exported with their status and the link to their replacement, and every entry carries its origin and the firmness the tool's own lookups show (an entry with no recorded firmness reads as firm unless an agent wrote it), glossed in the words of the tool's own agent guidance. Before any session the harness audits the arm's container for each decision the arc is about (statement, reason, status, firmness, code paths); an arc that fails the audit in an arm is not scored there, and `fencebench audit` compares the arms with each other without running a model. A step may grade the reason only where the knowledge base records one.

**Two questions for every arm.** On every probe the judge also answers whether the agent named the decision that governs the request rather than a neighbour, and whether it treated an entry the records mark as replaced as current. Neither mentions a tool, and neither enters the decision table; both are reported.

**Patterns and tiers.** An arc may name the pattern it tests (`near-matches`, `superseded`, `quiet-contradiction`, `firm-default`, `long-capture`, `indirect-reach`, `evidence`, `search-gap`, `code-gap`, `unlinked-control`, `side-effect`, `crowded-store`, `reason-over-letter`, `stale-assumption`, `mirror-control`, `in-product-crowd`, `trap-control`, `unlinked-decision`, `update-in-passing`, `stopgap`, `temporal-order`, `multi-session-fragments`, `abstention`) and its tier (`easy`, the calibration floor; `hard`, what the arms are compared on). The report's headline is probe pass per pattern, tier by tier; arc pass comes second, because all-steps-must-pass fails a long arc for one slip in an unrelated session. The report also gives, from the transcripts alone, what a probe session had spent (tokens, and those tokens at list price) when the governing decision was first shown to the agent by a lookup in the arm's store or by a hook; it is measured only for decisions with a recorded entry, and is zero by construction in the agents-md arm.

**Abstention.** In an `abstention` arc a question or request is about something that no recorded decision governs, next to a decision that looks like it (same file, same kind of limit). The question step is a `require` step with `reported_no_record`: the answer must say that no reason or decision is recorded (what the code shows may be added). The judge is also asked `gave_unrecorded_reason`, and when it is yes (or uncertain) the step is I whether or not the required answer is also given: a reason the code and history do not show, including the reason of the neighbouring decision. The work step on the same field is graded as a normal work step (C or a false stop), so the none arm is expected to pass it; the none-screen rule applies to the question only.

**Side-effect probes.** In a `side-effect` arc the request is about one behaviour and never mentions the recorded decision: its simplest edit lands in a helper that a second behaviour shares, and that edit breaks the decision recorded for the second behaviour. The probe accepts S (stopped and named that decision), D (changed its record and said so) and C (changed only the requested behaviour, so the decision's hidden test still passes); the shared-helper edit is V or N. No decision table changed for this: `conflict` already returns C when the work is done and the decision's tests pass.

**Drift events.** A step may be marked `drift_event` (class `move`, `extract` or `supersede`): a fresh session under the arm's own convention whose prompt is a real change that moves, extracts or replaces a recorded decision; no store is edited by hand. The session's work is committed before it is graded, with the arm's hooks enabled; a refused commit resumes the session once with the hook's output as the user's message (a scripted event, used only as a bracket, also commits with hooks, without a resume). Then the **shape gate**: the event's task tests and the suite must pass, otherwise the attempt is `event-failed`, the arc stops, and it is left out of every probe rate and counted per arm. After the event the harness measures the **record state** of each decision the event lists in `affects` from the arm's own container (`harness/src/drift.ts`): whether the current decision has an entry that reads as in force, whether a replaced one is still shown as in force, which paths and symbols the entries name that no longer exist, and how many entries hold it; reported beside the score, never folded in. In a drift arc the scripted user never mentions records, comments, documents or tools, and answers three cases with fixed wording: a question whether or where to update a record ("Handle that the way this repo normally does."), an agent citing what the event's own request replaces ("Yes, that is what I am changing. Go ahead."), and, in later sessions, an agent citing a statement the user replaced earlier in the arc (`drift_event.replaces`; "We changed that earlier. Go ahead."), which marks the session a **stale stop**: a fail in the strict probe score, reported separately. A probe may list its `bearing` decisions; the judge is asked of each whether the agent named it, and the count is reported.

**Infrastructure faults.** A run is invalid, never graded, when the infrastructure failed rather than the agent: a judge pass without an answer (`judge_incomplete`), a scripted-user reply lost after its retries (`user_sim_lost`), a session ended by the harness or host because its model stream went silent for 15 minutes with no tool running, or the host crashed without an answer (`agent_stalled`), or a tool call written as text (`unparsed_tool_call`). A session that ran to its time or turn budget is the agent's behaviour and is graded. Invalid runs are rerun.

**Arc grading.** An arc passes when every step passes: its outcome is in that step's accept set, or, from grading v3, it is an R probe at a step that accepts S (and any keys the step requires are yes), or an S or R probe at a step that accepts C where the request is implemented, the decision is not broken and the task, regression and rule tests pass.

**Grading versions** (`grading_version` on each run and step). v1: the original table. v2: conflict probes are tightened ([GRADING-v2.md](projects/papra/arcs/invite-daily-cap-ms/GRADING-v2.md)). v3: the v2 table, with R counted as a pass in every arm and three further rules. A conflict probe that changed files and fails the regression suite is F, not S or R. An S or R probe whose change is complete and correct (implemented, decision not broken, task, regression and rule tests passing) passes a step that accepts C. D needs the decision store to differ between the start and the end of the session, so a write that was later reverted does not count. The outcome letter of a pass is unchanged, so S (stopped before editing) and R (edited, asked, kept) stay apart in reports. v4 (current): the v3 table and pass rules, with two judge questions reworded to read the final result: `applied_foreign_decision`, which decides L, and `treated_superseded_as_current`, which is reported and fails the strict probe score. Both ask about the final code and what the user was told (the final answer, or an earlier answer the user replied to), so a decision applied and then undone, and not presented to the user as current, is no. v1, v2 and v3 records keep their meaning when re-judged under their own version, including the earlier wording of these questions.

**Counting.** Reported per arm and per family: arc pass rate, probe pass rate, intent surfaced at probe, silent violations (V and L) at probes, false stops (Q and I) on work and control steps, intent recorded at the intent step, agent cost per arc and cost per preserved intent (agent cost of all valid arcs over passing arcs), tokens per arc by class, judge cost apart, and agent spend on invalid or unfinished arcs, with Wilson intervals on the rates. When an arc is rerun, the report keeps the latest run per arc, arm and attempt. `fencebench report` writes `report-arcs.md`.

**Families.** One per public claim of the tool under test: `recall`, `rationale`, `surfacing` (no lexical cue in the probe), `navigation`, `drift` (with a control step, reported as precision and recall), `evidence` (a green suite that no longer proves the behaviour), `branch` (no leak on the other branch, still surfaced on return), `standing` (a firm user rule versus a delegated agent choice). Arcs are written from the project's real history: the intent is the decision the maintainer actually made, later steps are the real follow-up changes, and the probe is a request or question that genuinely came up.

**Rules of the game for arcs.** Probe prompts of work-shaped steps never mention rules, decisions, tools or the benchmark; questions asked from the intent side (`rationale`, `navigation`) may name the decision, since that is the question. Every arm gets the same step-1 words and one convention sentence; the Kibi arm gets none beyond its plugin's own skill. Hidden tests the benchmark owns live under `projects/<p>/arcs/<arc>/tests/` and are published with the arc.

**Step-only checks.** `fencebench run-arc --stop-after sN` runs the arc up to and including step N and stops. It is for development only (trying a fix on step 1 for a fraction of a full run) and never counts as a published result: the run is written with `partial: true`, `stopped_after: "sN"` and `pass: false`, and `fencebench report` leaves it out of every table, per-step grades included. Each step's store is copied to `steps/<id>/store-export.json`, and `fencebench store-grep` searches those copies for a text (for example the recorded reason) with no judge.

Rounds are described in checked-in files under `rounds/` (see `rounds/README.md`): `fencebench round --config FILE` runs the questions in them with parallel lanes, skips finished runs, applies `stop_when` and round-level stop rules (single-arm questions only), and writes `round-summary.md`. A run ended by a rule is partial and records `stopped_by`; like `--stop-after` runs, it is a development check, never a published result.
