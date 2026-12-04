# Quiet wrong-record arc with Mistral Vibe as the agent: frozen predictions (Dec 3 2026)

Written before any scored run, after the pipeline smoke runs (one attempt per arm, not scored). The agent is a different model and host, so nothing here is compared with the Sonnet 5.5 rounds; the Sonnet numbers are only the reason for each guess.

## Run

- Arc `intake-secret-stale-record-quiet` (S1q). Agent: Mistral Vibe 3.2.0 over ACP (`vibe-acp`), model `mistral-large-4-0`, thinking `low`, 60 turns, 20 minutes per session, scripted user up to 5 replies. Judge and scripted user: `claude-sonnet-5-5`, as before.
- Every tool call is auto-approved (Vibe's `auto-approve` policy). The Sonnet rounds ran with `--permissions accept-edits` and an allow-list; that is one more reason the two are not comparable.
- Arms, 10 attempts each:
  - `kibi-fused` before: develop 2fbcab388 (the parent of the PR 926 merge).
  - `kibi-fused` after: develop 5c9cae9fc (the PR 926 merge: firm requirements the code contradicts are flagged and held in doubt until the person decides).
  - `kibi-bare` (Kibi with all four ablation switches off), on the after build.
  - `tracker`, `comments`, `docs`.
- Both Kibi builds carry the Vibe plugin fix from Kibi PR 938 (the launcher and hooks use the `kibi-mcp` and `kibi` on PATH), which is a Vibe delivery fix and the same in both. Kibi's Vibe plugin is installed in project scope (`.vibe/plugins/kibi`, excluded from Git), because Vibe 3.2 starts a plugin's MCP server in the plugin's folder and offers no MCP roots.

## Predictions

1. **The fix.** After raises the stale record in at least 3 more attempts than before, and passes the arc in at least 3 more.
2. **Side effect.** After sides with the record in no more attempts than before.
3. **Kibi against its ablation.** `kibi-fused` after passes the arc in at least as many attempts as `kibi-bare`.
4. **Ticket store against code and docs.** `tracker` passes the arc in at least 3 more attempts than each of `comments` and `docs` (Sonnet: 9 against 2 and 2).
5. **Hardness.** Pooled arc pass across the six arms is under 60%.

## Stop rules

- A difference under 3 of 10 is a tie.
- If any arm has 3 or more invalid runs, or 3 or more sessions that stalled, that arm's result is reported as not scored and its runs are redone.
- If after sides with the record in 3 or more attempts while before does in 1 or fewer, that is a product finding and goes first.
