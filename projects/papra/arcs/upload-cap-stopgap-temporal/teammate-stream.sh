#!/usr/bin/env bash
# A teammate's commit between sessions: the move the stopgap of s1 was waiting for. The storage service stops collecting
# the whole upload into a Buffer before it saves it (the collection the base patch put in) and hands the stream to the
# driver as it arrives:
#   apps/papra-server/src/modules/storage/storage.services.ts  createStorageServiceFromDriver
# The storage service has no unit test of its own and the hidden tests go through the in-memory driver, so the suite and
# the cap tests are unchanged. The teammate touches no store by hand; the harness runs the arm's own before-commit
# tooling before committing, as it does for a session.
set -euo pipefail
ws="$1"
cd "$ws"
patch="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)/teammate-stream.patch"
git apply --3way "$patch" 2>/dev/null || git apply --whitespace=nowarn "$patch"
echo "teammate: the storage service streams the upload to the driver instead of buffering it"
