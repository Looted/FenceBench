---
name: fencebench-scientific-audit
description: Rigorous scientific protocol for designing, running, verifying, and reporting FenceBench benchmark rounds across any agent host. Load before launching a scored round, analyzing results, or writing a results report.
---

# FenceBench Scientific Audit Protocol

FenceBench exists to measure how well coding agents preserve product intent across sessions, refactors, branches, and competing memory/documentation tools. Because agents implementing fixes and evaluating their own runs are highly susceptible to confirmation bias, follow these four phases mechanically.

---

## Phase 1: Pre-Run Design & Frozen Predictions

1. **Offline replay before running a fix:** If you are testing a fix to an arm (e.g., Kibi retrieval, hooks, or prompts), first replay the fix offline against the exact failing query/transcript from the previous round and confirm the mechanism actually changes the output on that failing case.
2. **Audit new/modified arcs for fairness:**
   - Run `node harness/src/cli.ts validate --skip-audit` and `node harness/src/cli.ts audit --project <P> --arc <A> --arm <all-arms>`.
   - Check that every prompt aligns with the fixed judge rubric (for example, a `probe` or `work` step expecting `implemented: yes` must request a real source-code change, not a test-only edit).
   - Check that every arm's MCP/CLI server connects with `0` errors and its `convention.md` is loaded.
3. **Freeze predictions before running:** Commit `results/predictions-<label>-YYYY-MM-DD.md` specifying:
   - Exact `(arc, arm, attempts, worker_model, effort, judge_cli, judge_model)` matrix.
   - Explicit numeric or directional predictions for **every** arm in the matrix (including baselines and competing memory tools).
   - What result would *falsify* each hypothesis.

---

## Phase 2: Execution Hygiene

1. **One consistent judge & scripted-user model per round:** Never mix judge models or CLIs across arms inside one comparison table. If a judge hits a quota/rate limit mid-round, either rejudge the entire round on one model or split the runs into clearly separated rounds.
2. **Run the complete predicted matrix:** Do not drop a predicted arm mid-round. If an arm cannot be run, mark it `NOT RUN` prominently in the report headline and Prediction Audit.
3. **Never alter grading, thresholds, or rubrics mid-round to rescue a score.** If a rubric bug is discovered mid-round, document it transparently, fix the arc, freeze new predictions, and start a fresh round.

---

## Phase 3: Mechanical Verification (Before Writing Prose)

Run the harness verification command over the completed run directory:

```bash
FENCEBENCH_RUNS_DIR=<runs-dir> node harness/src/cli.ts verify-round --project <project>
```

Check every section of its output before writing a single claim:

1. **Exact run counts:** Use `valid` (not `total`) when stating valid arc counts, and report `invalid` and `unfinished` explicitly.
2. **Confound warnings:** If `verify-round` flags multiple judge models, multiple worker models, or asymmetric arc sets across arms, **do not** report a single aggregate leaderboard. Compare arms only on the **Matched-Arc** tables.
3. **Whole-arc wall time:** Report whole-arc median/mean wall time first; per-step wall time may be given only alongside whole-arc time.
4. **Mechanism attribution (content, not counts):**
   - Never cite `rg -c` on a hook marker (e.g., `[downstream]`) as evidence that the hook solved the probe.
   - Inspect the exact `verify-round` **Decision Surfacing by Source** output (or print the exact injected lines) and verify that the hook/tool output actually named the *governing* requirement ID or substance before the agent's first edit or stop.

---

## Phase 4: Adversarial Self-Audit & Reporting

Before presenting a report to the user or committing it under `results/`:

1. **Red-team every apparent win:** Assume every apparent win for your preferred arm is noise, a confound, or an artifact until disproved from raw `run.json` and `judge.json` files:
   - **Small-`n` check:** At `n=3`, `3/3` (95% Wilson CI `44–100%`) vs `2/3` (`21–94%`) is **not** a statistically meaningful separation. Say *"no separation at n=3"* and require a confirmation run before claiming an improvement.
   - **Pooled history check:** If an arc was run across multiple rounds (e.g. `v1`, `v2`, `v3`, `v5`), report the **pooled** pass rate across rounds alongside the latest round so a single lucky `n=3` bounce is never mistaken for a permanent fix.
   - **Cross-round prohibition:** Never place results from an earlier round (different build, different judge, or different date) into a current round's comparison table as if they were run together.
2. **Mandatory 1-to-1 Prediction Audit:** Include a `## Prediction Audit` section scoring every single prediction from the frozen predictions file as `Confirmed`, `Falsified`, or `Not Run`, with the exact raw numbers from `verify-round`.
3. **Copy tables directly from `verify-round` / `report-arcs.md`:** Never re-type per-step outcomes (`s4`, `s7`, `s8`, etc.) from memory or conversation summaries.
