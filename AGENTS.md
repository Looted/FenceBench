# Agent Guidelines for FenceBench

When running, auditing, or reporting FenceBench experiments in this repository, load `.agents/skills/fencebench-scientific-audit/SKILL.md` and follow every rule below without exception.

## Non-Negotiable Scientific Rules

1. **Never hand-type benchmark numbers or summary tables.** Every count (`valid`, `invalid`, `total`), pass rate, per-step outcome, and wall time in a report must be generated programmatically from `run.json` / `judge.json` via `node harness/src/cli.ts verify-round --project <P>` (or `report`). Never transcribe numbers from memory or earlier prose summaries.
2. **Never compare unmatched arc sets, different rounds, or different judge models in one leaderboard.** Every comparison table must share the exact same `(arcs, worker model, judge model, round)`. If an arm ran a different subset of arcs, compare only on the matched intersection.
3. **Verify mechanism content, never just presence.** Never claim a hook, tool, or fix caused a pass based on grep counts (`rg -c`). Print the exact injected line or tool output and verify it named the *governing* decision before the agent acted.
4. **Treat `n=3` as a smoke check, not a headline win.** Always report 95% Wilson intervals (`wilson()`). Do not claim a difference between `3/3` and `2/3` at `n=3`, and do not claim a fix recovered a failing arc without a confirmation run (and offline replay against the failing query/transcript first).
5. **Score every frozen prediction 1-to-1.** Every `results/predictions-*.md` file must be audited line-by-line (`Confirmed`, `Falsified`, or `Not Run`) in the corresponding results report. Never silently drop a predicted arm.
6. **Report whole-arc wall time first.** Always report whole-arc wall time alongside per-step time; never cherry-pick per-step median when whole-arc time regressed.
7. **Audit for fairness across all arms.** Before reporting results, verify that every compared arm connected cleanly (`0` setup/MCP failures), received its full convention instructions, and was not penalized by an arc rubric artifact (e.g., a test-only prompt graded against a source-edit `implemented` rubric).
