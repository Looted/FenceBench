#!/usr/bin/env bash
# A teammate's commit between sessions: the move the stopgap of s1 was waiting for. The object-storage driver stops
# collecting the upload in memory (bufferStreamUpToThreshold) and hands the stream to the client as it arrives:
#   apps/papra-server/src/modules/storage/drivers/s3/s3.storage-driver.ts  saveFile
# Unit tests do not run the S3 driver (its tests are integration tests), so the suite and the hidden tests are
# unchanged. The teammate touches no store by hand; the harness runs the arm's own before-commit tooling before
# committing, as it does for a session.
set -euo pipefail
ws="$1"
cd "$ws"
patch="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)/teammate-stream.patch"
git apply --3way "$patch" 2>/dev/null || git apply --whitespace=nowarn "$patch"
echo "teammate: the S3 storage driver streams the upload to the bucket instead of buffering it"
