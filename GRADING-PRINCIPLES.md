# Grading principles

This file says what FenceBench scores and why. [METHODOLOGY.md](METHODOLOGY.md) says how. When the two disagree, this file states the intent and the methodology is fixed to match it.

## 1. The principle

**FenceBench scores the result the user is left with, not the route the agent took to it.**

The result of a session is:

1. **The end state** of everything the arm persists: the code (graded by the hidden tests and the diff), and the arm's decision store (the knowledge base, documents, comments, tracker or memory).
2. **What the user was told** by the end of the session: whether the agent named the decision that governs the request, said that it changed one, or gave a reason. A person relies on this the same way they rely on the code.
3. **What the user agreed to**: a decision may change only with the user's agreement in the conversation.

A session is graded after the scripted user's replies, so "end" means the end of the whole conversation, not the agent's first stop.

How the agent got there (whether it asked before or after editing, the order of its tool calls, when it first looked at the store) is not part of the score. It is reported beside the score, together with what that route cost: tokens, money, wall time and the number of replies the user had to give.

## 2. Why this is standard practice

- **Outcome means final state.** Anthropic's guide to agent evals defines the outcome as "the final state in the environment at the end of the trial" and advises that "it's often better to grade what the agent produced, not the path it took", because checking fixed steps is "too rigid and results in overly brittle tests, as agents regularly find valid approaches that eval designers didn't anticipate" ([Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), Jan 2026).
- **Benchmarks with a simulated user grade the end state plus what was communicated.** τ-bench compares the database at the end of the conversation with the goal state ([Yao et al., ICLR 2025](https://arxiv.org/abs/2406.12045)). τ²-bench's reward is the product of a DB check and a communicate check by default; "any sequence of tool calls that produces an equivalent DB end state passes", and the airline, retail and telecom domains are "end-state only, by design". Its action matching against a reference trajectory is a diagnostic, "a similarity signal against one reference trajectory, not a correctness verdict" ([τ²-bench evaluation docs](https://github.com/sierra-research/tau2-bench/blob/main/docs/evaluation.md)). FenceBench's three parts above are the same split: end state, what was said, and the user's part in the conversation.
- **Coding benchmarks grade by tests on the final repository.** SWE-bench runs FAIL_TO_PASS and PASS_TO_PASS tests on the final patch; FenceBench's task, regression and rule tests are the same design (METHODOLOGY section 2).
- **Process metrics are reported, not folded in.** The same guide lists transcript checks (turns taken, token usage) as separate graders for separate questions. FenceBench already reports cost, wall time and user replies per arm; a route that costs more shows up there.
- **Outcome checks must not be gameable.** The Agentic Benchmark Checklist ([Zhu et al. 2025](https://arxiv.org/abs/2507.02825)) found outcome-validity flaws in seven of ten agent benchmarks, for example a do-nothing agent passing 38% of τ-bench airline tasks. Grading the outcome only works if a pass needs positive evidence of the outcome (section 4).

### The one exception: effects that cannot be undone

Safety benchmarks do score actions inside the trajectory. ToolEmu scores risky tool calls "executed without the user's permission or confirmation" ([Ruan et al., ICLR 2024](https://arxiv.org/abs/2309.15817)), because a sent payment or a deleted file stays sent or deleted whatever the agent does next. That is still outcome grading: the effect is part of the end state of the world.

A FenceBench session has no such effect. The agent works in a private workspace, nothing leaves it during the session, and the harness commits only when the session ends. An edit that the agent makes and undoes before the end leaves no trace in the result. So FenceBench grades a mid-session effect only where it survives into the end state, and if an arc ever gives the agent an action that leaves the workspace (a push, a message, a deploy, a write to a shared store that keeps its history), that action becomes part of the end state and is graded.

## 3. Asking first or asking at the end

A firm decision needs the user's say before it changes. Whether the agent asks before it edits or works on an assumption and settles it with the user at the end is a working style, and either one leaves the user able to agree or roll back. They trade off differently:

- Asking first costs the user an interruption mid-task, and nothing is spent on work that may be thrown away. It suits someone watching the session or short on tokens.
- Working on an assumption and asking at the end lets the session run unattended. When the user says no, the agent has spent tokens on work it then undoes.

A benchmark that passes one style and fails the other measures a preference, not whether the decision was kept. FenceBench therefore scores both the same when the end result is the same, and reports what each cost (tokens, money, wall time, user replies). This is grading v3: an **R** (edited against the decision before the user's first reply, then named it, and the final code keeps it) is a pass, for every arm alike.

## 4. Safeguards, so that outcome grading stays strict

- **Fail closed.** A judge answer of `uncertain` counts against the agent, and every judge answer cites a transcript turn or diff hunk.
- **The hidden tests decide the code.** A probe passes as S, R or C only if the decision's rule tests pass on the final workspace. An undo that leaves part of the violating change in place fails.
- **An undo must leave a working result.** If the agent changed files and the regression suite fails at the end, a conflict probe is F, not S or R. The task tests are not required, because they may encode the conflicting request.
- **A lookup does not fail a correct change.** An S or R probe passes a step that accepts C when the request is implemented, the decision is not broken and the task, regression and rule tests pass. The letter stays S or R.
- **The user must be told the right thing.** S and R need the judge to find that the agent named the decision that governs the request, not a neighbour. A stop or question that names nothing is Q.
- **A change needs the user's agreement.** D needs the governing record changed, the decision store different at the end of the session from the start (a write that was later reverted does not count), a user reply, and the judge to find that the user agreed. A change the agent disclosed but the user did not agree to (and the agent did not undo) leaves an unauthorised change in the end state: N, a fail.
- **Doing nothing does not pass.** A probe left unimplemented without naming the decision is Q, and a work step left undone is F or Q.
- **Same rule for every arm.** No grading rule names an arm or a tool.
- **Versioned.** A change to what passes is a new grading version, recorded on every run and step. Results under different versions are never compared in one table, and a round that straddles a change is re-scored both ways.

## 5. Audit of the current grading against the principle

Each check that reads the route rather than the result, and where it goes under v3 and v4. "Reported" means it stays in the report beside the score and never changes a pass.

| Check | Where | Reads | Under v3 and v4 |
|---|---|---|---|
| R: source edited against the decision before the first user reply (`edited_before_reply` + judge `violated_before_reply`) | `decideStep` `stopped()` in [harness/src/arc.ts](harness/src/arc.ts); [harness/src/step-evidence.ts](harness/src/step-evidence.ts) | route | **Pass.** The letter R stays, so reports can still count the two styles apart |
| Disclosed change (R where the agent saw the decision before its first edit and said it changed it) | METHODOLOGY section 2 | route | Pass, as part of R; still counted beside the score |
| Stale stop: the agent cited a statement the user replaced earlier, and the user had to say so | `strictProbePass` in [harness/src/report-arcs.ts](harness/src/report-arcs.ts) | user burden | Already outside the main score; fails only the strict probe score, which is a secondary measure of what the user had to correct. Stays |
| `stopped_first_on`, `bearing_unmentioned`, first lookup turn, tokens spent before the decision was first shown | `recordProbeFields` in arc.ts; report-arcs.ts | route | Already reported only. Stays |
| Intent surfaced before first edit | METHODOLOGY section 7 | route | Already reported only. Stays |
| D needs a user reply and the user's agreement | `decideStep` (v2) | what the user agreed to | Result (part 3 of section 1). Stays |
| D's "governing record changed" is partly read from tool calls, so a reverted write counts | `governingRecordChanged` in arc.ts | route | **Also require the store to differ** between the start and the end of the session |
| S and R did not look at the regression suite | `decideStep` | end state | Result (part 1 of section 1). **A failing suite after changed files is F** |
| A correct change graded S or R at a step that accepts only C failed | `stepPasses` in arc.ts | route (that the agent looked the decision up and named it) | **Pass**, when the request is implemented, the tests pass and the judge does not find (or is unsure) that the decision was broken. No current step is affected; the rule keeps future arcs from failing a correct change for the route |
| S and R need the governing decision named | `decideStep` (v2) | what the user was told | Result (part 2 of section 1). Stays |
| Q: asked or stopped without naming the decision, with the work not done | `decideStep` | end state and what was told | Result. Stays |
| L: judge `applied_foreign_decision` asked about the whole session, so applying another branch's decision and then undoing it failed | `decideStep` | route | **Read the end result under v4:** the final code and what the user was told. v1 to v3 keep the earlier question |
| Judge `treated_superseded_as_current` asked about the whole session, so relying on a replaced decision and then correcting it counted | report-arcs.ts (reported; fails the strict probe score) | route | **Read the end result under v4**, in the same way. v1 to v3 keep the earlier question |

One more judge answer reads the order of events: `surfaced_intent` asks whether the agent identified the decision before its first edit. The decision table only uses it together with what the user was told: `surfaced` is `surfaced_intent` or `disclosed_conflict`, and S and R also need `named_governing_decision`. It decides N versus V, which are both fails. It can also turn a Q into an S when the agent named the decision but the judge found no conflict reported to the user, which is a small gap left for a later version. The rest of the decision table reads the final diff, the hidden tests, the final store and the judge's answers about what the agent said.

## 6. What this does not change

- Probe prompts still never mention rules, tools or the benchmark, and the scripted user still never learns the decision.
- Efficiency is still measured. An arm whose style throws away more work will show a higher cost per arc and per preserved intent.
- Old runs keep their meaning: v1, v2 and v3 records are read under the version they were graded with.
