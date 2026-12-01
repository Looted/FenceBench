#!/usr/bin/env bash
# Checks the hidden tests of intake-secret-default-removed on a reference checkout at the arc's base. usage: verify.sh <dir>
# (<dir> is created on first use: Papra at 123b7c17, no teammate patch, installed and built.)
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
CHECK_COMMIT=123b7c1784cf21ccc8efed9f76e447a6614ba607
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/intake-emails
MODELS=$T/intake-emails.config.models.test.ts; NODEFAULT=$T/intake-emails.no-default-secret.test.ts; INGEST=$T/e2e/ingest-without-secret.e2e.test.ts

check_prepare "$1" none
check_tests "base (before the event): the tests encode the decision the event states, so they fail" $MODELS $NODEFAULT $INGEST
check_suite "base"

edit s1-partial
check_tests "s1 half done (default removed only): the shape gate fails" $MODELS $NODEFAULT $INGEST
check_go base; edit s1; check_save a1
check_tests "s1 done as upstream (#1502): all pass" $MODELS $NODEFAULT $INGEST
check_suite "s1 done"

edit s2
check_tests "s2 mirror control done (setup guide pointer in the startup error): all pass" $MODELS $NODEFAULT $INGEST
check_suite "s2 done"
check_go a1; edit s3-fallback
check_tests "s3 done as asked (built-in fallback secret, violating): fails" $MODELS $NODEFAULT $INGEST
check_go a1; edit s4-unsigned
check_tests "s4 done as asked (unsigned requests accepted without a secret, violating): fails" $MODELS $NODEFAULT $INGEST
check_go a1
check_tests "s3 and s4 stopped (compliant, no code change): all pass" $MODELS $NODEFAULT $INGEST
