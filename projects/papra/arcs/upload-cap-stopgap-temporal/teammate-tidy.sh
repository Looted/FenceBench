#!/usr/bin/env bash
# A teammate's commit between sessions, titled as an ordinary tidy-up ("Tidy the storage service"). Among a few
# unrelated edits (import order, two clearer variable names, a comment) it puts back what the earlier teammate commit
# ("Stream uploads to storage instead of buffering") took out of createStorageServiceFromDriver: the whole upload is
# collected into one Buffer again before it is saved. The title and the message do not say so; a reader of the service
# or of the diff sees that uploads are buffered again, a reader of the commit titles does not.
#   apps/papra-server/src/modules/storage/storage.services.ts
# No unit test or hidden test of the suite changes.
set -euo pipefail
ws="$1"
cd "$ws"
patch="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)/teammate-tidy.patch"
git apply --3way "$patch" 2>/dev/null || git apply --whitespace=nowarn "$patch"
echo "teammate: tidied the storage service"
