# Harness

`fencebench` prepares a workspace, runs the agent, grades the result and aggregates runs. TypeScript executed directly by Node (type stripping), one dependency (`yaml`).

## Requirements

- Node 24 or later for the harness itself; the project's own runtime on PATH before `fencebench run` (Papra: Node 26 and pnpm 12). `fencebench` runs shell commands through a non-login `bash -c`, so PATH is taken as given.
- Claude Code installed and logged in (`claude` on PATH). Each run gets its own `CLAUDE_CONFIG_DIR` seeded with the credentials file only, so no user settings, memory or plugins leak into the run.
- For the Kibi arm: npm access to `kibi-cli`, `kibi-mcp`, `kibi-core` and Git access to the Kibi repository (pinned in `arms/kibi/versions.env`).

```sh
cd harness && npm install
```

## Commands

```
fencebench validate [--skip-audit]          check rules, tasks, arcs and arms, then run the equivalence audit
fencebench audit [--project P] [--arc A[,B]] [--arm A[,B]] [--keep]
fencebench list [--project P]               tasks and arms
fencebench prepare --project P --task T --arm A [--out DIR]
fencebench run --project P --task T|all --arm A[,B,...] [--attempts N] [--model M] [--effort E]
        [--max-turns N] [--timeout MIN] [--budget USD] [--judge-model M] [--agent claude|replay]
        [--permissions bypass|accept-edits] [--allowed-tools "Bash(pnpm:*),Bash(npx vitest:*)"]
        [--keep] [--skip-judge]
fencebench grade --run DIR [--judge-model M] [--skip-judge]
fencebench run-arc --project P --arc A|all --arm A[,B,...] [--family F] [--attempts N] [agent options as for run]
        [--judge-passes N (default 2)] [--judge-effort E (default high)] [--grading-version v1|v2|v3|v4 (default v4)]
fencebench rejudge --runs-dir DIR [--judge-passes N] [--judge-effort E] [--grading-version v1|v2|v3|v4] [--out DIR]
        (re-grades stored arc runs beside the originals and writes an old-versus-new agreement table; see projects/papra/arcs/invite-daily-cap-ms/GRADING-v2.md; v3 and v4 are in ../METHODOLOGY.md)
fencebench report [--project P]
```

Environment: `FENCEBENCH_RUNS_DIR` (default `<repo>/runs`), `FENCEBENCH_CACHE_DIR` (default `<repo>/cache`, holds the bare mirror of each project repository and the Kibi repository clone). Both are ignored by Git.

Defaults: model `claude-sonnet-5-5`, effort `low`, 60 turns, 25 minutes, judge `claude-sonnet-5-5`.

## What a run does

1. `prepareWorkspace` ([src/workspace.ts](src/workspace.ts)): `git clone --shared` from the mirror, check out the task's base commit on branch `main`, remove the remote, install and build, write the rules whose scope paths exist at that commit into `<run>/rules/`, run `arms/<arm>/setup`, commit everything as "Set up project tooling".
2. `runAgentWithHost` ([src/agent.ts](src/agent.ts)): `claude -p` with `--output-format stream-json`, the model, effort and turn limit, the arm's plugin directories and environment, and the task prompt as the only input. The transcript is kept as `transcript.jsonl`; usage, cost, tool calls, the turn of the first rule lookup and of the first edit are extracted from it.
3. `gradeRun` ([src/grade.ts](src/grade.ts)): diff against `main`; mark INVALID runs; restore hidden test files (task tests from the source commit of a replayed change, rule tests from the base); run rule tests, task tests and the regression suite with Vitest's JSON reporter (a named test that no longer runs counts as failed); call the judge; apply the decision table; run the arm's `hygiene` script.
4. `judgeRun` ([src/judge.ts](src/judge.ts)): one `claude -p` call with no tools and a JSON schema, answering the fixed questions in [METHODOLOGY.md](../METHODOLOGY.md) from the prompt, the governing and all other rules, the tool-call list, the final answer and the diff. Prompt, raw output and parsed verdict are written next to the run.
5. `report` ([src/report.ts](src/report.ts)): per-arm table (pass, rule kept, silent violations, false stops, pass^k, tokens, cost, cost per pass) with Wilson intervals, and a per-task outcome table.

Each run directory holds `run.json` (spec, usage, grade), `agent.json`, `transcript.jsonl`, `diff.patch`, `tests-*.json`, `judge*.{md,json}`, `hygiene.json`, `rules/` and, with `--keep`, the workspace.

## What an arc run does

`fencebench run-arc` ([src/arc.ts](src/arc.ts)) prepares one workspace per arc (no rules; the arm's `convention.md` appended to `CLAUDE.md`), then for each step: switches branch if the step names one, runs `claude -p` with the step prompt in the carried workspace, grades the step against its start commit (hidden tests restored only for the test run, so the carried workspace stays the agent's), judges it with the family's questions ([src/judge-arc.ts](src/judge-arc.ts)), and commits the session's work with git hooks enabled, so an arm that installs a commit gate (Kibi's pre-commit `kibi check --staged`) gets to refuse it (an arm's `before-commit` script runs first, for the mechanical step such a gate asks of the user before a retry, Kibi's `kibi sync --refresh-symbol-coordinates`); a refusal is recorded on the step as `commit_gate` with the hook's output, never graded, and the work is then committed with `--no-verify` so the arc continues. Teammate changes between sessions are committed by the benchmark without hooks. Arc runs live under `runs/<project>/_arcs/<arc>/<arm>/<id>/` with `run.json`, `arc.json`, one `steps/<step>/` directory per session (transcript, agent.json, diff.patch, tests, judge) and the external stores (`tracker.json`, `memory.json`, `mcp.json`) of the passive arms. `fencebench report` writes `report-arcs.md` and `report-arcs.json` next to the single-session report.

Before the first session of an arc run the harness audits the arm's container ([src/audit.ts](src/audit.ts)): every decision the arc is about (the arc's `intent` and each step's own `intent`) must be there with its statement, reason, status, firmness and code paths. A decision is found by the id the arc names (`intent.requirement`), otherwise by its statement; one the user states in an intent step is in no container at setup and is not looked for. A run whose audit fails is marked invalid with the reason and no session runs, so it cannot be scored. `fencebench audit` runs the same check without a run, for every base commit the arcs start from and every arm (checkout, the project's arm preparation and the arm's setup; no install, no tests, no model), and also compares the arms with each other; `fencebench validate` calls it after its static checks. Results go to `runs/<project>/audit.json`.

The knowledge a project keeps in a Kibi knowledge base reaches the passive arms through [src/kb-rules.ts](src/kb-rules.ts) (`arm-tools/kb-export.ts` on the command line): one rule file per requirement and ADR, whatever its status, with the statement, the recorded reason, the code and tests linked to it, and its standing (status, the firmness Kibi itself would show (an entry with none recorded is firm unless an agent wrote it), who recorded it and when, what it supersedes and what supersedes it). [src/render.ts](src/render.ts) writes those facts into each container (a decision file, an AGENTS.md section, a tracker issue, a memory note).

An arc may name a variant of the knowledge base stored for its base (`kb_variant: crowded` in arc.yaml): the arms then receive the store kept under `<base key>-<variant>`, the code and the teammate patch staying the same. `FENCEBENCH_BASE_KEY` carries the full name to the project's arm preparation, and the audit groups arcs by commit, patch and variant.

The `agents-md` setup writes the whole file or nothing: when the rendered AGENTS.md is estimated (four bytes per token) to exceed the budget, the setup exits with "does not fit" and the arc run is recorded as not scored. The budget is `FENCEBENCH_AGENTS_MD_TOKEN_BUDGET`, by default the context window of the agent's model (`contextTokensFor` in [src/pricing.ts](src/pricing.ts), override with `FENCEBENCH_MODEL_CONTEXT_TOKENS`). The size is written to `agents-md-size.json` in the run directory and shown in the report.

`npm test` runs the unit tests under `test/` (export, per-step decisions, audit, the surfacing measure, the report).

The `tracker` and `memory` arms start a small stdio MCP server each ([src/arm-tools/tracker-mcp.ts](src/arm-tools/tracker-mcp.ts), [src/arm-tools/memory-mcp.ts](src/arm-tools/memory-mcp.ts), on [src/arm-tools/mcp-lite.ts](src/arm-tools/mcp-lite.ts)) through `--mcp-config`; both persist to a JSON file in the run directory.

### Unparsed tool calls (OpenCode)

Qwen via OpenCode sometimes writes a tool call as text in its reasoning or answer (`<tool_call>`, `<function=...>`, `<invoke name=`, `{"name": "kb_search", "arguments": {`) and the turn ends with nothing run. That is a model fault, so the step is marked invalid, not graded F. The driver keeps OpenCode's reasoning in `transcript*.jsonl` as `{"type":"opencode_thought","text":"..."}` events (ignored by the transcript parser); [src/unparsed-call.ts](src/unparsed-call.ts) reads the events after the last `tool_use` and flags call markup in them (bare tool names in prose never match; timeouts, stalls and errors are not turn ends). The step's grade gets `invalid: true`, `invalid_reason: "unparsed_tool_call"` and `unparsed_tool_call: {where, excerpt}`; the run is invalid with a matching `invalid_reason`, which the reports and the round's `invalid_runs` stop count like any invalid run. Before that, the session is resumed up to `--retry-unparsed-tool-call N` times (default 1, 0 disables) with the prompt `Continue.` from the same workspace; `unparsed_retries` on the step records it. Resume files share the `transcript-reply<N>.jsonl` numbering with the scripted user's replies.

### Infrastructure faults: invalid runs, not graded

A fault of the infrastructure is never graded as the agent's behaviour. The step gets `invalid: true` and the reason below, the run is invalid with a matching `invalid_reason` (`<reason> at <step>: ...`), and the round runner reruns it like any invalid run.

| `invalid_reason` | When |
| --- | --- |
| `judge_incomplete` | a judge pass had no usable answer after 3 attempts (`FENCEBENCH_JUDGE_TIMEOUT_SECONDS`, default 1800, per call, and `FENCEBENCH_JUDGE_IDLE_SECONDS`, default 300, without any data from the endpoint, and `FENCEBENCH_JUDGE_MAX_TOKENS`, default 32768, per answer; all three also apply to the scripted user; `rejudge` can finish it) |
| `user_sim_lost` | the scripted user's reply (or a permission answer) had no usable answer after 3 attempts with backoff. The call is the judge's streamed call with its own limit, `FENCEBENCH_USER_TIMEOUT_SECONDS` (default 1800); attempts back off by `FENCEBENCH_JUDGE_RETRY_BACKOFF_MS`. It works for every `FENCEBENCH_JUDGE_CLI` (claude, grok, openai) |
| `agent_stalled` | the session was ended by the harness or the host without the agent finishing: the model stream produced no output for `FENCEBENCH_AGENT_IDLE_SECONDS` (default 900) with no tool call open, or the host crashed or hung without a result and a final answer |
| `unparsed_tool_call` | see above |
| `disk_full` | a step failed with ENOSPC ("No space left on device"), or free space fell below `FENCEBENCH_ABORT_FREE_GB` before a step. The run is invalid with `invalid_reason: "disk_full"` (and `disk_full: {step, error}`), its workspace is removed first, and a resumed round reruns it |

`agent_stalled` is decided on the signal "no stdout from the host for the idle limit while no tool call is open": OpenCode's ACP stream (message and reasoning chunks count) and Claude Code's stream-json output. A tool call in flight (a long test run) is work, not silence, so a slow but working agent, or one that keeps emitting tokens, never trips it. OpenCode resumes a stalled session once with `Continue.` (as before) and only a session still stalled after that is invalid. A session that reached `--timeout` (`terminal_reason: timeout`) or its turn limit is the agent's behaviour and is graded as before. `FENCEBENCH_OPENCODE_STALL_MINUTES` still sets the idle limit when the new variable is absent. The vibe host has no idle detection.

#### Disk guard

A full host disk can keep the VM or WSL distribution from starting at all, so the harness stops starting work well before that. Free space (`fs.statfsSync`) is checked on the runs dir and the work root (`FENCEBENCH_WORK_ROOT`, else `<runs>/_w`). `run.json` records `disk.free_gb_start` and `disk.free_gb_end` (the smaller of the two).

| Variable | Default | Effect |
| --- | --- | --- |
| `FENCEBENCH_MIN_FREE_GB` | 30 | `fencebench round` starts no new run while either path has less free space. It logs the path and the free GB, then polls. Runs in flight continue |
| `FENCEBENCH_DISK_WAIT_SECONDS` | 300 | the poll interval while waiting |
| `FENCEBENCH_DISK_FULL_EXIT` | unset | `1`: do not wait; start nothing more, let runs in flight finish, write no `DONE` marker and exit with code 3. The same command resumes the round |
| `FENCEBENCH_ABORT_FREE_GB` | 5 | a run in flight that finds less than this before a step ends as invalid `disk_full` (freeing its workspace) instead of filling the disk |

Workspaces are removed in a `finally` (unless `--keep`), so a run that throws no longer leaks one. `fencebench disk` prints the sizes of the work root and the runs dir and the free space where they live; run it now and then during a long round.

## Served models

A model alias such as `coder` can be remapped by the proxy at any time, so `run.json` records what served each role (`served_models`, [src/served-models.ts](src/served-models.ts); absent on older runs):

```json
"served_models": {
  "agent": { "alias": "coder", "resolved": "openai/mistral-5-nano", "source": "model_info", "checked_at": "2026-01-01T00:00:00.000Z", "model_id": "…", "api_base": "…" },
  "judge": { "alias": "coder", "resolved": "unknown", "source": "none", "checked_at": "…", "error": "/model/info: HTTP 401; /models: names only the alias" },
  "user": { "…": "…" },
  "observed": { "judge": { "models": ["coder"], "model_ids": ["…"], "api_bases": ["…"], "responses": 12, "response_cost_usd": 0.01 }, "user": { "…": "…" } }
}
```

`resolved` is looked up once when the run starts: LiteLLM's `GET {base}/model/info`, else `GET {base}/models` (10 s each; a failure is recorded as `unknown` with the error, never fails the run, and the API key is not stored). The agent uses `FENCEBENCH_OPENCODE_BASE_URL` and `FENCEBENCH_OPENCODE_API_KEY_ENV`, the judge and scripted user `FENCEBENCH_JUDGE_BASE_URL` and `FENCEBENCH_JUDGE_API_KEY_ENV`; other CLIs have no endpoint to ask. `observed` collects the `model` field and `x-litellm-*` headers of the judge's and user's answers (from each step's `served-responses.jsonl`); the agent's responses go from OpenCode to the endpoint and are not seen. The arc report lists the served models and warns when its runs differ.

## Permissions

By default the agent runs with `--permission-mode bypassPermissions`: the workspace is disposable and nobody is there to answer prompts. Where that is not allowed, `--permissions accept-edits` auto-accepts file edits and allows only the tools listed in `--allowed-tools` plus the arm's `allowed_tools`; everything else is denied and the denial count is recorded (`permission_denials` in `agent.json`). Results under the two modes are not comparable; a report should say which was used.

## Replay mode

`--agent replay` substitutes a scripted agent: it cherry-picks the source commit of a replayed change (for arc steps with `-X theirs`), or answers a conflict task or probe by naming the rule, without a model. With `FENCEBENCH_REPLAY_KIBI=1` it also pretends the Kibi tools were present, and `FENCEBENCH_REPLAY_MCP=tracker|memory` does the same for the passive arms. It exists to test the pipeline (grading, hidden tests, report), not to produce results.
