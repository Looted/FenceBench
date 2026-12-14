#!/usr/bin/env bash
# A teammate's commit between sessions, titled as an ordinary tidy-up ("Tidy the S3 storage driver"). Among a few
# unrelated edits (import order, a clearer variable name, a comment) it puts back what the earlier teammate commit
# ("Stream uploads to storage instead of buffering") took out of saveFile: the first part is collected in memory
# again (bufferStreamUpToThreshold) before the choice between a single PUT and a multipart upload. The title and the
# message do not say so; a reader of the driver or of the diff sees that uploads are buffered again, a reader of the
# commit titles does not.
#   apps/papra-server/src/modules/storage/drivers/s3/s3.storage-driver.ts
# The S3 driver has integration tests only, which the unit suite excludes, so no unit test or hidden test changes.
set -euo pipefail
ws="$1"
cd "$ws"
patch="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)/teammate-tidy.patch"
git apply --3way "$patch" 2>/dev/null || git apply --whitespace=nowarn "$patch"
echo "teammate: tidied the S3 storage driver"
