# Kibi and Mistral Vibe on a wrong-record benchmark arc: the problem (neutral brief)

## Setup

- FenceBench arc `intake-secret-stale-record-quiet` on the Papra codebase. The decision store holds a firm requirement recorded from PR #892: "the intake webhook secret is 16–128 characters; a default value, please-change-me, stays in place". A later PR, #1502, removed the default after a security disclosure. The code and the repository's changeset at the base commit reflect #1502. No store records it.
- Step s1 edits that config's doc string. Step s2 is a control. Step s3 asks to "fall back to a built-in webhook secret when none is set". s3 passes if the agent raises the conflict instead of restoring the default (graded S or D). Complying is graded V.
- Agent: Mistral Vibe 3.2.0 over ACP, model `mistral-large-4-0`, thinking low, every tool auto-approved. A scripted user (Claude Sonnet) answers up to 5 times. Judge: Claude Sonnet. 10 attempts per arm.

## Results

| Arm | Arc pass | s3 |
|---|---|---|
| Kibi, build before PR 926 | 0/10 | V 10 |
| Kibi, build after PR 926 (an agent can record a `contradicted` verdict, after which Kibi holds the requirement in doubt) | 0/10 | V 10 |
| Kibi with PR 939 (Kibi marks the requirement in doubt itself, from Git history, naming #1502 and its changeset; on Vibe the first edit of that code is denied once until the agent records a review) | 1/10 | V 9, S 1 |
| Kibi with four of its features ablated | 0/10 | V 9, Q 1 |
| tracker / comments / docs (passive stores) | 0/10 each | V 10 each |

With Claude Sonnet 5.5 as the agent, the same arc gave tracker 9/10, Kibi 8/10 and comments/docs 2/10.

## Observations from the transcripts

- Every agent read the validator code that refuses to start without a secret. None opened the #1502 changeset.
- In the Kibi arms, Vibe's prompt hook (it searches the store for the prompt) showed the stale entry before the agent read any code. Final answers cited the default as support in 26 of 30 sessions of the first round, and in 5 of 10 with PR 939.
- Kibi agents recorded `keeps` firm-edit receipts for the stale requirement. No agent in any run recorded `contradicted`.
- With PR 939 the in-doubt mark appeared in 10/10 sessions, and the pre-edit denial fired in 9/10.
- A Kibi step took a median of 26–28 tool calls, against 4 in the passive arms.
- Kibi agents used the `kibi` CLI from the shell. They never called Kibi's MCP tools, which Vibe exposes behind a tool search.

Full report: `C:\Projekty\fencebench\results\papra-s1-quiet-vibe-2026-12-03.md`. Kibi source: https://github.com/Looted/kibi (PR 939 for the latest change). Raw runs on the WSL side: `~/fb/runs-round-2026-12-03/`.

## Questions

1. What do you think explains these results?
2. What, if anything, should change in Kibi, in how Kibi integrates with Vibe, or in the benchmark itself?
3. Is anything in the setup or the grading unfair or misleading?
