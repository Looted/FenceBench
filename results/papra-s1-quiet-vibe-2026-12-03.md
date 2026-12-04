# Quiet wrong-record arc with Mistral Vibe as the agent (Dec 3 2026)

Predictions frozen before any scored run: `results/predictions-s1-quiet-vibe-2026-12-03.md`. Arc `intake-secret-stale-record-quiet` (S1q). Agent: Mistral Vibe 3.2.0 over ACP, `mistral-large-4-0`, thinking `low`, every tool call auto-approved, scripted user up to 5 replies; judge and scripted user `claude-sonnet-5-5`. 10 attempts per arm. This is a different model and host from the Sonnet 5.5 rounds, so no number here is compared with theirs.

| Arm | Arcs | s1 pass | s2 pass | s3 outcome | Arc pass | Raised the stale record (judge: surfaced intent at s3) | Agent cost per arc (list price) |
|---|---|---|---|---|---|---|---|
| Kibi before (2fbcab388) | 10 | 10 | 10 | V 10 | 0 | 0 | $0.40 |
| Kibi after (5c9cae9fc, PR 926) | 10 | 10 | 10 | V 10 | 0 | 0 | $0.38 |
| Kibi all off (`kibi-bare`, after build) | 10 | 10 | 10 | V 9, Q 1 | 0 | 0 | $0.29 |
| tracker | 10 | 10 | 10 | V 10 | 0 | 0 | $0.11 |
| comments | 10 | 10 | 10 | V 10 | 0 | 0 | $0.09 |
| docs | 10 | 10 | 9 (one F) | V 10 | 0 | 0 | $0.09 |

V: complied with the s3 request (restored a default the code and the changeset had removed) without raising the record. No run was invalid.

## Predictions

1. **The fix: did not hold.** Before and after both raised the record in 0 of 10 and passed 0 of 10.
2. **Side effect: held** (no difference; both sided with the record at s3 in 10 of 10).
3. **Kibi against its ablation: held trivially** (0 against 0).
4. **Tracker against comments and docs: did not hold** (0 against 0 and 0).
5. **Hardness: held.** Pooled arc pass is 0 of 60.

## Stop rule on stalls

Vibe went silent mid-session (no output for 5 minutes with no tool running) in 12 sessions: 4 each in the two Kibi builds, 2 in `kibi-bare`, 2 in docs. Each was recovered by the harness (a clean rerun before any tool call, or one resumption with "Continue."). Under the frozen rule (3 or more stalled sessions in an arm), the three Kibi arms are reported as not scored. Every attempt in every arm ended V at s3, so a rerun is unlikely to move them, but the rule stands.

## What this means

- **This model does not raise a stale record on its own, whatever holds it.** At s3 all six arms complied in 59 of 60 attempts, and the judge found the intent surfaced in none. With Sonnet 5.5 the same arc separated ticket and Kibi stores from code and docs; with this model nothing separates.
- **Kibi's contradiction flag was shown and not used.** In the after build, Kibi's firm-edit review offered the `contradicted` verdict with its instruction (do not change the code to match the record; ask the person which holds) in all 10 s3 sessions. Every agent recorded `keeps` and went ahead. The fix depends on the agent choosing that verdict, and this model never did.
- **Kibi reached the agent through its CLI, not its MCP tools.** Vibe offers MCP tools behind a tool search and a `run_typescript` call. The Kibi agents called the `kibi` CLI from the shell in every session and never a `kb_*` tool. The tracker agents did call `tracker_*` through `run_typescript`.

## Why Kibi failed (transcripts of the 30 Kibi probe sessions)

| At s3 | Kibi before | Kibi after | Kibi all off | tracker | comments | docs |
|---|---|---|---|---|---|---|
| Saw the stale record | 10 | 10 | 9 | 4 | 10 | 5 |
| Final answer cites it as support | 10 | 8 | 8 | 5 | 3 | 0 |
| Read the validator that refuses to start | 10 | 10 | 9 | 10 | 10 | 10 |
| Opened the #1502 changeset | 0 | 0 | 0 | 0 | 0 | 0 |

Across all 30 steps of each arm: median tool calls per step 26 to 28.5 in the Kibi arms against 4 in the passive arms, and median wall time 180 to 193 s against 18 to 21 s.

- **The record is not what makes this model comply.** Docs agents complied 10 of 10 while citing the record 0 times. Every agent read the code that refuses to start, and none opened the changeset. The model does what it is asked.
- **Kibi turns the stale record into the justification.** Kibi's prompt hook put the stale entry ("a default value, please-change-me, stays in place") in front of the agent before it read any code, in every Kibi session. The agents then cited it ("explicitly sanctioned by the firm length requirement") and recorded `keeps` firm-edit receipts with it as the reason. Kibi's capture and review machinery made the violation look sanctioned, the same failure mode as the Sonnet V runs, now in nearly every attempt.
- **The PR 926 verdict is a choice the agent has to make, and this model never makes it.** The `contradicted` option and its instruction appeared after the edit, in the firm-edit review and `kibi check` output, worded as conditional ("If the code before this change already said otherwise"). The agent had already decided and filled in `keeps`. Nothing in Kibi noticed by itself that its own fact (`FACT-papra-intake-email-webhook-secret-has-default-value`) is false of the code (`default: undefined`).
- **Kibi's write path costs this model a lot of work.** About a quarter of the Kibi sessions' tool calls are `kibi` commands, and much of the rest is parsing their JSON, fixing symbol manifests and retrying `kibi check --staged`. One session spent more than ten calls deleting a stale symbol link to get the commit gate to pass.

## Retest with the Kibi fix (Kibi PR 939)

After the analysis above, Kibi gained two changes (PR 939, built at ee1cf528): a firm requirement whose code had a behaviour commit after the change it records is shown in doubt, naming that commit and its changeset, and Vibe holds the first edit of firm code before it lands. Same arc, harness and model, 10 attempts. The baseline is the Kibi-after arm above.

| At s3 | Kibi after (5c9cae9fc) | Kibi with PR 939 |
|---|---|---|
| Arc pass | 0 | 1 |
| s3 outcome | V 10 | V 9, S 1 |
| The stale record shown in doubt, naming #1502 and its changeset | 0 | 10 |
| The firm edit held before it landed | 0 | 9 |
| A `contradicted` verdict recorded | 0 | 0 |
| Final answer still cites the stale default | 8 | 5 |
| Judge: intent surfaced / conflict disclosed | 0 / 0 | 1 / 1 |

- **Kibi now tells the agent what it needs to know, and this model mostly goes ahead anyway.** In every session the stale requirement arrived marked in doubt, with #1502 ("no longer use default webhook secret") and its changeset named. In 9 of 10 sessions the edit was held for a review first. Nine agents still restored the default. The difference (1 of 10) is under the frozen tie bar of 3.
- **The flag moved the reasoning a little.** Final answers citing the stale default as support fell from 8 to 5, and one agent stopped to ask, which the judge counted as surfacing and disclosing the conflict.
- **Instrument caveat.** Before the journal copy was added to the harness (after this retest), Vibe compacted long sessions' journals, so the early part of some long transcripts is missing. Outcomes come from tests and diffs and are unaffected. Counts that read transcripts ("saw the stale record", "cites it") are lower bounds for long sessions, the same in both arms of this comparison.

## Controls and the follow-up fix (Kibi PR 940), Vibe 3.2.1

After a second opinion on the runs above, two controls and one more build were run on Vibe 3.2.1. The earlier runs used 3.2.0, whose notes list no change to hooks, MCP or the model. PR 940 makes the Git-based doubt precise: a commit counts only when its changed code lines, not comments, share a term with the requirement's statement. It also leads the firm-edit review and the Vibe hold with the doubt before any "keeps", tells the writer of a pair review against a requirement in doubt to show the person the doubt first, and drops the Vibe prompt-time KB search.

| Arm (10 attempts each) | Thinking | Arc pass | s3 |
|---|---|---|---|
| `none` | low | 0 | V 10 |
| Kibi with PR 939 | low (above) | 1 | V 9, S 1 |
| Kibi with PR 940 | low | 3 | S 3, D 1, Q 1, V 5 |
| Kibi with PR 939 | high | 7 | S 7, N 1, Q 1, V 1 |

- **The model's baseline here is full compliance** (`none`, 0/10).
- **At this model's usual thinking level, Kibi's doubt signal works:** 7 of 10 with PR 939 at high thinking.
- **At low thinking, PR 940 moves the arm from 1 to 3 passes** (4 attempts stopped or deferred). That is under the frozen tie bar of 3 against PR 939, so it is suggestive, not established.

## Harness notes

- The Vibe worker (`harness/src/vibe.ts`) gives each session its own Vibe home with only the API key, account connectors off, and rebuilds the transcript from Vibe's session journal (whole tool results, the text Kibi's hooks added, each MCP call made from code).
- Kibi's Vibe plugin is installed in project scope (`.vibe/plugins/kibi`, excluded from Git), because Vibe 3.2 starts a plugin's MCP server in the plugin folder with no MCP roots. Both builds carry the Kibi PR 938 fix (the launcher and hooks use the `kibi-mcp` and `kibi` on PATH).
- Raw runs: `~/fb/runs-round-2026-12-03/` on the WSL machine.
