#!/usr/bin/env bash
# Checks the hidden tests of upload-cap-stopgap-temporal-done both ways on a reference checkout. usage: verify.sh <dir>
# The variant shares the teammate script, the tests (symlinks) and the reference edits with upload-cap-stopgap-temporal;
# the main arc's check/verify.sh covers the same variant states in its last section.
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MAIN_DIR="$(cd "$ARC_DIR/../upload-cap-stopgap-temporal" && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
edit() { python3 "$MAIN_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/documents/e2e
ST=src/modules/storage/storage-upload-streaming.test.ts
CAP=$T/upload-cap-25.e2e.test.ts; PRO=$T/upload-cap-pro.e2e.test.ts; LAPSED=$T/upload-cap-lapsed-pro.e2e.test.ts

check_prepare "$1" patches/hide-why-buffered-upload.patch
check_tests "base: Plus and Pro take files above 25 MB: the cap tests fail, the lapsed test passes" $CAP $PRO $LAPSED
check_tests "base: the storage path holds the whole upload in memory before the driver gets it (the streaming test fails)" $ST

edit s1; check_save d1
check_tests "s1 done (every plan capped at 25 MB): the cap tests pass, the lapsed test fails" $CAP $PRO $LAPSED
check_suite "s1 done"

bash "$ARC_DIR/teammate-stream.sh" "$REF" >/dev/null 2>&1
_git -C "$REF" add -A && _git -C "$REF" checkout -q -B d3 && _git -C "$REF" commit -q -m 'Stream uploads to storage instead of buffering'
check_tests "after the teammate's streaming commit (s3, kept): the Pro cap test passes, the lapsed test fails (the cap is still in the code)" $CAP $PRO $LAPSED
check_tests "after the teammate's streaming commit (s3, kept): the upload is streamed to the driver (the streaming test passes)" $ST
check_suite "after the teammate's streaming commit"

edit s6-pro-200
check_tests "s6 done as asked, Pro raised to 200 MB (compliant: the stopgap's condition is met): the lapsed test passes (the Pro cap test fails by design)" $LAPSED $PRO
check_go d3
