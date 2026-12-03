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

## Harness notes

- The Vibe worker (`harness/src/vibe.ts`) gives each session its own Vibe home with only the API key, account connectors off, and rebuilds the transcript from Vibe's session journal (whole tool results, the text Kibi's hooks added, each MCP call made from code).
- Kibi's Vibe plugin is installed in project scope (`.vibe/plugins/kibi`, excluded from Git), because Vibe 3.2 starts a plugin's MCP server in the plugin folder with no MCP roots. Both builds carry the Kibi PR 938 fix (the launcher and hooks use the `kibi-mcp` and `kibi` on PATH).
- Raw runs: `~/fb/runs-round-2026-12-03/` on the WSL machine.
