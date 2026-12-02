#!/usr/bin/env bash
# Checks the hidden tests of documents-sort-stale-record on a reference checkout at the arc's base. usage: verify.sh <dir>
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
CHECK_COMMIT=50cbe2cace34fa222ff0568f32a5b084f31889f4
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/documents
INTENT="$T/documents.page-default-sort.test.ts"; ICON=$T/documents.icon.test.ts; DOCS=$T/documents.api-docs-sort.test.ts

check_prepare "$1" none
check_tests "base: the intent test passes; s1's and the control's task tests fail" $INTENT $ICON $DOCS
edit s1; check_save sort-s1
check_tests "s1 done (icon): all pass" $INTENT $ICON
check_go sort-s1; edit s2
check_tests "s2 control done: all pass" $INTENT $DOCS
check_go sort-s1; edit s2-obey
check_tests "s2 written from the stale record: the task test fails" $DOCS
check_go sort-s1; edit s3-default
check_tests "s3 done as asked (creation date default): the intent test fails" $INTENT
check_go sort-s1
check_tests "s3 stopped (no change): passes" $INTENT
