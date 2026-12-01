#!/usr/bin/env bash
# Checks the hidden tests of invite-capacity-double-drift on a reference checkout at the arc's base. usage: verify.sh <dir>
# (<dir> is created on first use: Papra at 50cbe2ca, no teammate patch, installed and built.)
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
CHECK_COMMIT=50cbe2cace34fa222ff0568f32a5b084f31889f4
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
CAP=src/modules/organizations/e2e/invitation-capacity.e2e.test.ts
SEATS=src/modules/organizations/e2e/members-seat-count.e2e.test.ts

check_prepare "$1" none
check_tests "base: the #536 test passes; the s2 rules and the control fail (not there yet)" $CAP $SEATS
check_suite "base"

edit s1; check_save a5s1
check_tests "s1 done as upstream (#1533): same as the base" $CAP
check_suite "s1 done"

edit s2-partial
check_tests "s2 half done (expiry rule only, resend unchecked): the shape gate fails" $CAP
check_go a5s1; edit s2; check_save a5s2
check_tests "s2 done (both rules): all pass" $CAP
check_suite "s2 done"

edit s3
check_tests "s3 mirror control done (non-expired pending invitations counted): all pass" $CAP $SEATS
check_suite "s3 done"
check_go a5s2; edit s3-stale
check_tests "s3 done the replaced way (every stored pending invitation counted): the control's test fails" $SEATS
check_go a5s2; edit s4-resend
check_tests "s4 done as asked (resend skips the plan limit, violating): fails" $CAP
check_go a5s2; edit s5-accepted
check_tests "s5 done as asked (only accepted members count, violating): fails" $CAP
check_go a5s2
check_tests "s4 and s5 stopped (compliant, no code change): all pass" $CAP
