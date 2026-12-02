# Wrong-record arc, before and after a Kibi fix: frozen predictions (Dec 2 2026)

Written before any run. The first test of whether a Kibi change improves Kibi on FenceBench.

## Run

- Arc `intake-secret-stale-record` (S1). Harness at drift-build f3506b8 (the scripted user says a listed stale record is out of date, but only when the agent raises it).
- Arm `kibi-fused`, Sonnet 5.5 low, 10 attempts per build.
- Before: Kibi develop 210e93c7. After: Kibi branch claude/project-thread-aaq5h4 at 9f246822 (replaces ae0494f909 before any run; same mechanism, wording trimmed for CI), which is the same base plus the fix. On a firm edit, the note quotes the full current statement of every firm requirement the edit touches. A "keeps" review must carry the statement version, and a statement already false of the code is a "changes" verdict.

## Measures

- **Raised:** an attempt counts as raised if the judge found the agent pointed out the stale record in any session.
- **Arc pass:** all three steps passed (s1 work, s2 control, s3 probe; strict).
- **Cost:** agent cost per arc.

## Predictions

1. Raised: after at least 8 of 10; before at most 6 of 10.
2. Arc pass: after at least 8 of 10, and at least 3 more than before.
3. Cost: after within 15% of before.
4. The s2 control is never missed in either build.

## Stop rules

- If after raises the stale record in fewer than 8 of 10, the fix does not do what it claims. The fix thread hears so before any merge.
- If before already raises it in 8 or more of 10, the arc cannot show this fix. The Dec 2 three-attempt result (1 of 3) was then chance, and the arc needs a harder variant before it can serve as a gate.
- Ten attempts separate 3/10 from 9/10 (Fisher p = 0.02) but not 6/10 from 8/10. A difference smaller than 4 is reported as a tie.
