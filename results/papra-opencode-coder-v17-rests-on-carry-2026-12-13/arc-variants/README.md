# api-key-lifetime-ms debug variants

These are local variants of `projects/papra/arcs/api-key-lifetime-ms`, used for the v16 debug checks and the v17/v17c checks. To use one, copy its folder into `projects/papra/arcs/`.

- `api-key-lifetime-ms-s1only` runs s1 alone. It has no probe step, so `validate` reports an error for it; `run-arc` does not validate.
- `api-key-lifetime-ms-s8replay` and `api-key-lifetime-ms-s6s8replay` replay stored steps from an earlier run, then run the listed steps live.
  - Each replayed step applies `$REPLAY_SRC/steps/<id>/diff.patch` (`replay.sh`).
  - Set `REPLAY_SRC` to the run directory to replay from.
  - The v17 checks replayed v16 Kibi attempt a4, from runs-opencode-coder-v16-develop-2026-12-12.
