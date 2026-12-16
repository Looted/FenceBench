# Rounds

A round file is a checked-in, validated description of a set of runs. `fencebench validate` checks every file here; `fencebench round --config rounds/FILE.yaml [--question ARC/NAME]` runs it.

```yaml
project: papra
runs_dir: runs/rounds/NAME        # each question gets <runs_dir>/<arc>--<question> (or its own runs_dir)
env: { KEY: value }               # passed to every run; kibi_build: DIR sets KIBI_SOURCE_PACKS (DIR holds the packs, the .tgz files, e.g. ~/fb/kibi-builds/<name>/packs)
defaults: { attempts: 10, lanes: 3, agent: opencode, model: km-ai-192/coder, judge-model: coder, user-replies: 5 }   # run-arc options, see below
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
        target: { pass: 2, of: 3 }                  # counts graded arc passes (full runs) or check results (partial runs)
        stop_round_when: [target_reached, target_out_of_reach, { invalid_runs: 2 }]
```

- Run-arc options: `agent`, `model`, `effort`, `judge-model`, `user-model`, `user-style`, `user-replies`, `retry-unparsed-tool-call`, `max-turns`, `timeout`, `budget`, `permissions`, `allowed-tools`, `skip-judge`, `keep` go under `defaults` or in a question (the question wins) and are passed as flags to each child `run-arc`. The same flags on the command line (`fencebench round --config FILE --model M --user-replies 3`) override the config for every question. `model` for `agent: opencode` is the provider/model id (`km-ai-192/coder`).
- `stop_after` set to the arc's last step (or a `stop_when` rule at the last step) stops nothing: the run is a full run, graded and reported normally. Only a stop before the last step makes a run partial.
- A failed step stops nothing unless a `stop_when` rule says so.
- A question with `compare_arms: true` or more than one arm cannot use `stop_when` or `stop_round_when`: stopping early skews pass rates between arms. Validation rejects it.
- A step whose agent turn ended on an unparsed tool call (see the harness README) makes the whole run invalid, not a graded fail. It counts in `invalid_runs`, is rerun on resume and shows `unparsed_tool_call: ...` as the run's `invalid_reason`.
- Runs already finished in the question's directory are skipped, so a resume is the same command. Invalid runs are rerun.
- Round stops only stop starting new runs; runs already started finish. Every stop keeps its files; a stopped run records `stopped_by` (step and rule) in run.json and is partial.
- At the end the question's directory holds `round-summary.md`, `round-summary.json` (runs, steps, stops, checks, wall time, the round-stop reason) and a `DONE` marker; logs are in `logs/`. Per run it reports the graded pass (a full run's arc pass; for a partial run the last graded step's) and the step outcomes, and separately whether the `checks` held. The `target` counts the graded arc pass for full runs and the checks for partial runs.
- Partial runs are development checks: never published, never in report pass rates.
