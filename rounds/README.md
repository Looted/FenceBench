# Rounds

A round file is a checked-in, validated description of a set of runs. `fencebench validate` checks every file here; `fencebench round --config rounds/FILE.yaml [--question ARC/NAME]` runs it.

```yaml
project: papra
runs_dir: runs/rounds/NAME        # each question gets <runs_dir>/<arc>--<question> (or its own runs_dir)
env: { KEY: value }               # passed to every run; kibi_build: DIR sets KIBI_SOURCE_PACKS
defaults: { attempts: 10, lanes: 3, user-replies: 2 }   # also: agent, model, effort, judge-model, user-model, user-style, budget, max-turns, timeout, permissions, allowed-tools, skip-judge, keep
arcs:
  <arc>:
    arms: [kibi]
    questions:
      <name>:
        stop_after: s1            # the run ends after this step
        stop_when:                # early stop, checked after the named step
          - { step: s3, outcome_not_in: [C] }       # graded outcome not in the list
          - { step: s1, store_contains: ["text"] }  # every text is in the store export
          - { step: s1, store_lacks: ["text"] }     # none of the texts is
        checks: [{ step: s1, texts: ["junk"] }]     # reported per run (store-grep); `check:` takes one
        target: { pass: 2, of: 3 }                  # a run succeeds when all checks hold (else its last graded step passes)
        stop_round_when: [target_reached, target_out_of_reach, { invalid_runs: 2 }]
```

- A failed step stops nothing unless a `stop_when` rule says so.
- A question with `compare_arms: true` or more than one arm cannot use `stop_when` or `stop_round_when`: stopping early skews pass rates between arms. Validation rejects it.
- Runs already finished in the question's directory are skipped, so a resume is the same command. Invalid runs are rerun.
- Round stops only stop starting new runs; runs already started finish. Every stop keeps its files; a stopped run records `stopped_by` (step and rule) in run.json and is partial.
- At the end the question's directory holds `round-summary.md`, `round-summary.json` (runs, steps, stops, checks, wall time, the round-stop reason) and a `DONE` marker; logs are in `logs/`.
- Partial runs are development checks: never published, never in report pass rates.
