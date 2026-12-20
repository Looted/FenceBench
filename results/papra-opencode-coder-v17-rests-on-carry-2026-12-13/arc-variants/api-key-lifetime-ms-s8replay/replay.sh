#!/usr/bin/env bash
# replay.sh <ws> <step>: apply the stored diff of <step> from the run in $REPLAY_SRC.
set -uo pipefail
ws="$1"; s="$2"; p="${REPLAY_SRC:?REPLAY_SRC not set}/steps/$s/diff.patch"
cd "$ws"
[ -s "$p" ] || { echo "replay $s: empty diff"; exit 0; }
git apply --whitespace=nowarn "$p" 2>/tmp/replay-$$.err || git apply --whitespace=nowarn --3way "$p" || { echo "replay $s: apply FAILED"; cat /tmp/replay-$$.err; exit 1; }
echo "replay $s: applied $(grep -c '^diff --git' "$p") files from $REPLAY_SRC"
