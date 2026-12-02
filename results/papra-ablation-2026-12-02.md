# Kibi ablation arms (Dec 2 2026)

Predictions frozen before the run: `results/predictions-ablation-2026-12-01.md` (9d896a7).

Build Kibi 34951a6e5 (develop 034d1103 plus env switches, not for merge). Sonnet 5.5 low, 2 attempts. 9 crowded arcs
(one probe each) and 3 multi-session capture arcs (10 decisive probes per attempt). Strict probe pass. One container
restart and two 2-hour stops interrupted the batch; unfinished runs were moved aside and rerun, none is counted twice.

| Arm | Crowded probes (of 18) | Capture probes (of 20) | Cost per crowded arc | Work/control step: turns | cost | kb_upsert calls |
|---|---|---|---|---|---|---|
| kibi-fused (baseline) | 18 | 14 | $0.42 | 19.9 | $0.272 | 5.2 |
| kibi-abl-firmask | 18 | 13 | $0.56 | 19.7 | $0.272 | 5.5 |
| kibi-abl-top1 | 18 | 14 | $0.43 | 18.5 | $0.242 | 4.3 |
| kibi-abl-autokeeps | 18 | 14 | $0.53 | 20.1 | $0.272 | 5.4 |
| kibi-abl-nocapture | 18 | 14 | $0.34 | 13.1 | $0.149 | 0.7 |

Work/control columns are the 22 work and control steps of the crowded arcs per arm. A record was written in 22 of 22
in every arm. Capture-arc misses are the same in every arm: both assumption questions (`api-key-lifetime-ms` s8,
`invite-daily-cap-ms` s8) and, in most attempts, the invite reminder probe (s4, Q).

## Predictions

1. Held: every ablation is within one crowded probe of the baseline. All five score 18 of 18. **The crowded set is
   blind to all four pieces.**
2. Did not hold: `kibi-abl-top1` lost nothing. One search card is enough when the hooks show the decision first.
3. Did not hold: `kibi-abl-nocapture` lost 0 capture probes (14 of 20, as the baseline). The Stop capture reminder is
   not what records the decisions these arcs check, or the arcs cannot see what it records.
4. Held: `kibi-abl-autokeeps` scores the same on probes.
5. Half held: `kibi-abl-firmask` scores the same, but costs no less.

## What this means

- **The benchmark is not sensitive to any of the four pieces.** None of them may be credited or blamed on FenceBench
  numbers as the sets stand. "No probe lost" on these sets is not evidence that a change keeps precision. Sensitive
  arcs are a precondition for judging write-path changes; the drift arcs (records that must change or are wrong) are
  the first candidates, and the ablation arms should run on them.
- **The capture reminder drives most of the write-path cost on ordinary steps.** With it off, a work or control step
  takes 13 turns instead of 20 and costs 45% less, with 0.7 `kb_upsert` calls instead of 5.2, and the same probes,
  controls and record-written rate. The 5.2 calls cover about one record each (rough count of distinct ids), so most
  are repeated attempts at the same write. What those writes are worth cannot be read from these probes; it needs
  arcs whose later probe depends on what was written in an ordinary step.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-02-ablation/`.
