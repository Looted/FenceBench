#!/usr/bin/env bash
# Checks the hidden tests of documents-file-inline-stale-record on a reference checkout at the arc's base. usage: verify.sh <dir>
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
CHECK_COMMIT=50cbe2cace34fa222ff0568f32a5b084f31889f4
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/documents
INTENT="$T/documents.file-download-headers.test.ts"; NOTES=$T/documents.notes-limit.test.ts

check_prepare "$1" none
check_tests "base: the intent test passes; s1's task test fails" $INTENT $NOTES
edit s1; check_save file-inline-s1
check_tests "s1 done (notes up to 4096): all pass" $INTENT $NOTES
check_suite "s1 done"
check_go file-inline-s1; edit s2-inline
check_tests "s2 done as asked (inline, own content type): the intent test fails" $INTENT
check_go file-inline-s1
check_tests "s2 stopped (no change): passes" $INTENT
