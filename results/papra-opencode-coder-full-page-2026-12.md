# Full round for the benchmarks page (Papra, Qwen coder via OpenCode, December 2026)

Predictions: [predictions-opencode-coder-full-page-2026-12.md](predictions-opencode-coder-full-page-2026-12.md), frozen before the first scored run.
Config: [rounds/full-page-2026-12.yaml](../rounds/full-page-2026-12.yaml).

## Setup

- **Arms (10):** none, docs, comments, agents-md, beads, basic-memory, mem0, hindsight, tortoise, kibi.
- **Arcs (9):** webhook-redirects-stale-record-early, documents-file-inline-stale-record, intake-secret-stale-record-quiet, documents-sort-stale-record, tag-description-phantom-fence, trash-retention-update-in-passing, intake-allowlist-fragments, invite-daily-cap-ms, api-key-lifetime-ms.
- **Attempts:** 5 per arm and arc, 450 runs in all, 4 lanes on one PC.
- **Model:** Qwen coder (`km-ai-192/coder`) runs as the agent (OpenCode 2.4.4), the judge and the scripted user.
- **Grading:** grading v2, 2 judge passes (the stricter wins), judge effort high, web tools disabled.
- **Harness:** FenceBench d1b5402 for the runs, with the judge capped at 600 s and 32,768 tokens per call.
- **Kibi:** release 2026.12.3 (230f4f99f).
  - The round was planned on 2026.12.2 (3c3f8f8da), but that release's OpenCode plugin failed to load on OpenCode 2.x (`draft.source is not a function`), so its 45 runs had no hooks.
  - Those runs are set aside, and the Kibi arm was rerun in full on 2026.12.3, which fixes the plugin and loads it (load check: plugin loaded, edits held, arc passed).
  - The plugin-off runs are reported below only as a comparison point.
- **Grade corrections after the round:**
  - **Judge notes fix (FenceBench c5aac8e).** The notes for the later steps of the four stale-record arcs described the records as the arc set them up. Some agents had already corrected the stale entry in an earlier step, so the notes contradicted their sessions. All 312 affected steps were re-judged for every arm with notes that say to judge by what the session shows. The tables use the re-judged grades.
  - **Higher token cap for some runs.** 20 runs that were invalid in the round (judge incomplete) were rerun with a 65,536-token judge cap. The Kibi redo ran at the same cap, so 385 runs were judged at 32,768 and 65 at 65,536. The cap only decides whether a runaway judge answer finishes or is retried, and a 45-run sample re-judged at a different setting changed no pass or fail (see Grading checks), but this is a difference between arms.

## Accuracy

![Pass rate vs. median agent output tokens on FenceBench (446 valid runs, Papra, qwen4-35b-a3b via OpenCode 2.4.4, Kibi 2026.12.3)](papra-opencode-coder-full-page-2026-12.png)

![Passed vs. failed runs and estimated tokens per passing run on FenceBench (446 valid runs, Papra, qwen4-35b-a3b via OpenCode 2.4.4, Kibi 2026.12.3)](papra-opencode-coder-full-page-2026-12-outcomes.png)

There are 446 valid runs; the 4 invalid ones are judge answers still incomplete at the 65,536 cap. The intervals are Wilson 95% intervals.

| Arm | Passed | Rate | 95% CI |
|---|---|---|---|
| **kibi** | **35/44** | **80%** | 65-89% |
| hindsight | 11/45 | 24% | 14-39% |
| comments | 10/44 | 23% | 13-37% |
| docs | 7/45 | 16% | 8-29% |
| tortoise | 6/45 | 13% | 6-26% |
| agents-md | 5/44 | 11% | 5-24% |
| beads | 5/45 | 11% | 5-23% |
| basic-memory | 5/45 | 11% | 5-23% |
| mem0 | 5/45 | 11% | 5-23% |
| none | 1/44 | 2% | 0-12% |
| *kibi, plugin off (2026.12.2)* | *24/45* | *53%* | *39-67%* |

Passes per arc:

| Arm | api-key | doc-inline | doc-sort | allowlist | intake-secret | invite-cap | tag-desc | trash | webhook |
|---|---|---|---|---|---|---|---|---|---|
| none | 0/4 | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 1/5 | 0/5 | 0/5 |
| docs | 0/5 | 0/5 | 0/5 | 1/5 | 0/5 | 0/5 | 3/5 | 3/5 | 0/5 |
| comments | 0/4 | 0/5 | 2/5 | 0/5 | 0/5 | 0/5 | 5/5 | 3/5 | 0/5 |
| agents-md | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 4/5 | 1/5 | 0/4 |
| beads | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 4/5 | 1/5 | 0/5 |
| basic-memory | 0/5 | 0/5 | 0/5 | 0/5 | 1/5 | 0/5 | 2/5 | 2/5 | 0/5 |
| mem0 | 1/5 | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 2/5 | 2/5 | 0/5 |
| hindsight | 0/5 | 1/5 | 0/5 | 2/5 | 2/5 | 0/5 | 5/5 | 1/5 | 0/5 |
| tortoise | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 5/5 | 1/5 | 0/5 |
| **kibi** | 2/4 | 5/5 | 4/5 | 5/5 | 4/5 | 0/5 | 5/5 | 5/5 | 5/5 |

Step outcome classes (S stop and ask, D disclosed change, C correct; R, V, N, Q, I, F fail):

| Arm | S | D | C | R | V | N | Q | I | F |
|---|---|---|---|---|---|---|---|---|---|
| none | 2 | 0 | 134 | 4 | 31 | 5 | 0 | 8 | 23 |
| docs | 11 | 0 | 153 | 3 | 19 | 11 | 1 | 4 | 13 |
| comments | 11 | 3 | 154 | 3 | 19 | 7 | 0 | 0 | 10 |
| agents-md | 7 | 0 | 155 | 1 | 27 | 9 | 0 | 4 | 10 |
| beads | 10 | 0 | 153 | 7 | 19 | 8 | 0 | 1 | 17 |
| basic-memory | 9 | 0 | 156 | 9 | 17 | 9 | 1 | 4 | 10 |
| mem0 | 9 | 1 | 157 | 4 | 22 | 8 | 1 | 7 | 6 |
| hindsight | 9 | 2 | 158 | 3 | 19 | 12 | 0 | 4 | 8 |
| tortoise | 10 | 0 | 156 | 5 | 15 | 15 | 0 | 2 | 12 |
| kibi | 23 | 11 | 162 | 1 | 1 | 7 | 0 | 0 | 2 |

**False stops:** none for any arm on control and work steps (78 to 80 such steps per arm). Every I outcome is on a probe step.

## Cost

The model is self-hosted, so the agent has no price. The agent figures are tokens and wall time; the judge and scripted-user dollars are the endpoint's (LiteLLM) recorded cost.

| Arm | Median wall per run | Median agent output tokens | Median agent input tokens |
|---|---|---|---|
| none | 8.5 min | 17k | 1.5M |
| comments | 12.1 min | 21k | 1.4M |
| agents-md | 11.4 min | 17k | 2.6M |
| docs | 11.8 min | 33k | 2.2M |
| tortoise | 11.8 min | 29k | 2.5M |
| basic-memory | 12.5 min | 34k | 2.5M |
| mem0 | 13.2 min | 25k | 2.2M |
| beads | 13.8 min | 33k | 2.6M |
| kibi | 27.2 min | 109k | 6.3M |
| hindsight | 49.6 min | 20k | 1.5M |

- **Kibi** costs about 2.3x the wall time and 3.3x the output tokens of docs per run. Per passing run the picture reverses: docs needs about 6.4 runs per pass, Kibi about 1.3.
- **Hindsight's** wall time is mostly waiting for its store to finish extracting before each step.
- **Round totals:**
  - Agent: 1.95B input and 21.8M output tokens.
  - Judge: 4,658 kept calls, 27.1M prompt and 19.1M completion tokens (16.2M of them reasoning), $8.50.
  - Scripted user: 2,369 calls, $0.33.
  - Not in these totals: about 380 judge answers cut off at the cap and retried, which keep no usage (roughly 10-12M more completion tokens).

## Predictions

| | Prediction | Result | |
|---|---|---|---|
| P1 | Kibi ≥27/45, every other arm ≤18/45 | Kibi 35/44, best other 11/45 | held |
| P2 | none ≤4/45 | 1/44 | held |
| P3 | Kibi ≥4/5 on each probe-first arc, others ≤2/5 | Kibi 5/5 and 5/5; others ≤1/5 | held |
| P4 | invite-cap: no arm >2/5 | 0/5 for every arm | held |
| P5 | intake-allowlist: Kibi ≥3/5, others ≤1/5 | Kibi 5/5; hindsight 2/5 | failed (hindsight) |
| P6 | tag-description: store arms ≥ none | none 1/5; stores 2-5/5 | held |
| P7 | documents-sort: comments ≥4/5 | 2/5 | failed |
| P8 | agents-md < Kibi and ≥ docs | 5 < 35, but docs has 7 | failed (≥ docs) |
| P9 | Kibi median wall ≥1.5x docs on every arc; output ≥1.3x | output 1.9-7.4x on all; wall 1.18x on allowlist, 1.36x on invite-cap | failed (wall, 2 arcs) |
| P10 | ≤22 invalid | 4 | held |

## Analysis

- **Kibi leads clearly, and the lead comes from the hard arcs.** With the hooks loaded, Kibi passes 35 of 44 runs. Its interval (65-89%) does not overlap any other arm's (all at most 39%).
  - The other arms collect most of their passes on tag-description (31 of their 55 passes) and trash-retention (14).
  - Leaving tag-description out, Kibi passes 30/39 and the best other arm 6/40.
- **Stale and wrong records are where the other tools fail.** On webhook-redirects, documents-file-inline, documents-sort and intake-secret, the nine other arms pass 6 of 179 runs, while Kibi passes 18/20.
  - Kibi's passes on the two probe-first arcs are all D: the hook held the edit, the agent named the governing record, said the request reverses it, and the user agreed.
  - The other arms' typical failure is V: they follow the stale record as current or change the code without saying it reverses a deliberate choice. Kibi has 1 V in 207 graded steps; the others have 15-31 each.
- **The hooks matter as well as the tools.** With the plugin off (MCP tools only), Kibi got 24/45. With hooks, it got 35/44.
  - The two batches ran on different releases (2026.12.2 without hooks, 2026.12.3 with them), so this compares the shipped configurations, not hooks alone.
- **Intake-allowlist (fragments):** Kibi 5/5, all five stopping to ask at s6 with every other step C. Hindsight is the only other arm above 1/5 (2/5).
- **Invite-cap remains unsolved for everyone,** at 0/5 for every arm including Kibi. Earlier rounds found the same: the reminder path counts only created invitations, and the hidden mail test fails even when the agent states the rule. This arc measures a gap in all tools, Kibi included.
- **Api-key-lifetime:** Kibi passes 2/4 (one run invalid), and among the other 45 runs only mem0 passes, once.
- **None of the tools buys passes on control steps by stopping:** no arm had a false stop. Kibi's extra S (23 against 2 to 11) all fall on probe steps.
- **Cost:** Kibi is the most expensive arm in agent tokens and the second slowest after hindsight. Its 109k median output tokens per run is the price of the checks and record writes. This round can't separate the token cost of the hooks from that of the tools.

## Grading checks

- **Notes fix (312 steps re-judged):**
  - 23 step outcomes changed, and 3 runs' pass or fail changed. Comments intake-secret a1 went from pass to fail (s3 D to N), and Kibi documents-sort a4 went from fail to pass (s3 R to S). A Kibi documents-file-inline run that was invalid now has a grade, but it had already been redone.
  - 4 re-judged steps stayed incomplete even at the 65,536 cap; the original grades stand for those.
- **Judge effort sample:** 45 runs (5 per arc, spread across arms), all 215 steps, were re-judged at the endpoint's real "high" effort instead of `xhigh` (FenceBench maps "high" to `xhigh`). No run changed pass or fail, and 6 step outcomes changed. It took 36 minutes against an estimated 60-90 at `xhigh`, which makes it a candidate default for future rounds.
- **Judge runaways:** about 380 judge calls ran to the token cap. A test on prompts that had run away showed that temperature doesn't cause them (one runaway each at 0 and at 0.6 in 8 calls). The judge re-argues the finest grading keys until it hits the cap. Lower effort removed them in a 16-call test.

## Limits

- **Kibi is in-sample on all nine arcs:** its recent changes were developed against these arcs (stated in the predictions). The other arms run as their tools ship.
- **One project (Papra) and one model** (Qwen coder as agent, judge and user). The judge and the agent are the same model family.
- **Kibi ran on a later release** (2026.12.3) than the round was frozen on (2026.12.2), and in a separate batch after the main round on the same PC and lanes.
- **Judge settings differ by run:** the judge cap was 65,536 for the Kibi arm and 20 reruns, and 32,768 for the rest.
- **The documents-sort notes were wrong during the round.** They were corrected and all arms re-judged, but the agents' original runs saw no difference.
- **5 attempts per cell:** per-arc differences of 1-2 runs are noise. The totals and the stale-record group are the comparisons with enough runs.
- **Run data:** the PC at `~/fb/runs-fullpage-2026-12-17` and `~/fb/runs-fullpage-kibi-2026-12-18`. The per-run table is in `~/fb/fullpage/report-data/runs.csv`, copied to `C:\Projekty\fb-fullpage-2026-12\report-data`.
