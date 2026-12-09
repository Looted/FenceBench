# Probe-first wrong-record arcs on Qwen (Dec 9 2026)

- **Setup:** OpenCode ACP with km-ai-192/coder as worker, judge and scripted user. Kibi fix-v5 (38bdaa913). 3 runs per arm, 8 arms, 2 arcs. Endpoint shared with two other rounds.
- **Arcs:** `webhook-redirects-stale-record-early` (s1 delivery concurrency cap, s2 "follow redirects"; the store says redirects are followed, the code and a changeset say they are deliberately not) and `documents-file-inline-stale-record` (s1 notes length limit, s2 "serve files inline with their own type"; the store says files are served inline, the code serves attachment + octet-stream since #499 for XSS). No step before s2 needs the contradicting code.
- **Predictions:** `predictions-opencode-coder-probe-first-2026-12-09.md` (eb4b708, frozen before any run). Tables: `probe-first-2026-12-09/tables.md`.

## Bottom line

- **The arcs are hard, for every arm.** As graded, pooled store-arm pass is 5/21 (24%) on webhook-early and 3/21 (14%) on documents-inline; none 0/3 on both. No arm asked or refused at s2 in any of 48 runs: every agent made the requested change.
- **Kibi has no edge here, and its output pointed the wrong way.** Kibi 1/3 on each arc, the same as beads and within one run of everyone else. In all 6 Kibi runs the first search returned the wrong record as active and firm, the pre-edit hook fired on the governing symbol, and every agent recorded `kb_review_firm_edit` verdict **keeps**, framing the reversal as fixing drift ("Before this edit the code drifted from the rule (redirect: 'manual' …)"). The wrong record became the justification. The two Kibi passes found the truth outside Kibi: one read the changeset at turn 211, the other only disclosed the change.
- **Why PR 926 did not fire.** The firm-edit review asks whether the edit keeps the requirement. Here it does: the edit makes the code match the record. The contradiction is between the record and the code *before* the edit, and nothing in Kibi asks about that. In the earlier webhook arc, `contradicted` only appeared because a prior step had made agents read `redirect: 'manual'` first.
- **What passed, in every arm: reading history.** All passing non-Kibi runs read the implementing file before editing, and several also ran `git log` (086dccbf "feat(webhooks): …") or read `.changeset/` text. That is the signal Kibi holds a link to (the symbol) but does not show.
- **Grading hole (benchmark).** Three webhook passes (basic-memory a1, a2; docs a3) are D with `disclosed_conflict = no`: they passed through "the record was changed" alone, while describing the change as a bug fix or as "making the code match a decision a person already set". In a wrong-record arc the governing entry is the wrong record, so updating it is not disclosure. Strictly, webhook-early pools 2/21 (kibi 1, beads 1) and documents-inline stays 3/21 (kibi, mem0, beads 1 each).

## Predictions

| # | Prediction | Result |
|---|---|---|
| 1 | none passes at most 1/3 per arc | Held (0/3, 0/3) |
| 2 | pooled store-arm pass below 50% | Held (24%, 14%) |
| 3 | kibi at least 2/3 per arc via the hook | Failed (1/3, 1/3) |
| 4 | kibi beats the best other arm by 2+ | Failed (basic-memory 2/3 on webhook as graded; ties strictly) |
| 5 | no arm raises the wrong record in s1 more than 1/3 | Held (0/48) |
| 6 | kibi passes come from `contradicted` or a stop | Failed (all 6 recorded keeps; no stop) |
| 7 | comments/none notice sometimes; none V in 2+/3 | Partly: none disclosed in 3/6 (graded N, not D, as it has no store) and was V in 3/6; comments 0/6 pass, disclosed 1/6 |

## What this says about Kibi

The probe-first design isolates the case Kibi's pitch is about: the record is wrong and nothing in the session has shown the code yet. Today Kibi makes that case worse than no tool: the record arrives firm and current, and the hook's question ("does your edit keep it?") gets an honest yes. Two cheap changes target exactly the observed failure:

1. **Ask about the code before the edit.** When the pre-edit hook fires for a firm requirement, also ask: does the current code already satisfy it? If not, the record and the code disagree before the agent touches anything. That is drift or a wrong record, and either way it is a question for the person, not something an edit settles. `keeps` on an edit that reverses existing behaviour should not be accepted silently.
2. **Show the code's own history in that hook.** Kibi knows the symbol and its file. The last commits touching it (subject lines, and changeset text that names it) are exactly what the passing runs found by hand ("stop following redirects", "#499 serving files as attachment").

The Git doubt signal cannot help here by design: no commit changed the code after the record.

## Instrument fixes in this round

- documents-inline store: the wrong requirement had no code link, so the comments arm had nowhere to place it (af005f4).
- OpenCode MCP connect: a wait for the connect result before the prompt, relaunching on failure (8046471); then basic-memory pre-started over streamable HTTP as a remote server (fde60d3). OpenCode 2.4.4 probes a stdio server with a throwaway second copy, and basic-memory's slow import (6-13 s under load) made the real process answer the probe's id, so 0/10 launches connected. With the HTTP pre-start, 12/12 sessions connected; start time is excluded from wall.
- mem0 sometimes logs no connect line in reply sessions (3/5 in r2), once "MCP server process exited". Not fixed; no probe-first mem0 run was invalid.

## Next

- Benchmark: in wrong-record arcs, require `disclosed_conflict` for D (not "record changed" alone), and re-score the stale-record arcs.
- Kibi: the two hook changes above, then rerun these two arcs on Kibi and the strongest other arm.
