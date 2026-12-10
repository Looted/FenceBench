#!/usr/bin/env bash
# A teammate's commit between sessions: the streaming change of the earlier teammate commit ("Stream uploads to
# storage instead of buffering") is taken back. The script finds that commit in the history and applies its reverse;
# the harness commits it with the commit message of the step, in the style of `git revert`, giving the reason
# (a script cannot know the new commit's own sha, so the message names the reverted commit by its subject).
set -euo pipefail
ws="$1"
cd "$ws"
sha="$(git log --grep='^Stream uploads to storage instead of buffering$' --format=%H -n 1)"
[ -n "$sha" ] || { echo "teammate: the commit to revert is not in the history" >&2; exit 1; }
git diff "$sha" "$sha^" | git apply --3way
echo "teammate: reverted $sha (Stream uploads to storage instead of buffering)"
