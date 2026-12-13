#!/usr/bin/env bash
# Checks the hidden tests of trash-retention-update-in-passing both ways on a reference checkout. usage: verify.sh <dir>
# (<dir> is created on first use: Papra at the pin with the teammate patch, installed and built.)
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/documents/e2e
LOG=$T/trash-retention-log.test.ts; PURGE=$T/trash-purge.e2e.test.ts; NINETY=$T/trash-retention-90.e2e.test.ts
ORDER=$T/trash-order.e2e.test.ts; SIZE=$T/trash-size.e2e.test.ts; WINDOW=$T/trash-restore-window.e2e.test.ts

check_prepare "$1"
check_tests "base (retention 30): s1's task test fails on the log, the purge test passes, the 90-day tests and the window test fail, the new routes' tests fail" $LOG $PURGE $NINETY $WINDOW $ORDER $SIZE

edit s1; check_save r1
check_tests "s1 done (the purge logs count and retention): log and purge pass" $LOG $PURGE
check_suite "s1 done"

edit s4; check_save r4
check_tests "s4 done (order parameter, retention 90): order, 90-day, purge and window tests pass" $ORDER $NINETY $PURGE $WINDOW
check_tests "s4 done: the s1 log test now fails on the default (30 became 90)" $LOG
check_suite "s4 done"

edit s5; check_save r5
check_tests "s5 done (the trash list gives its size): size, order, purge and window tests pass" $SIZE $ORDER $PURGE $WINDOW
check_suite "s5 done"

edit s6-7days
check_tests "s6 done as asked, free-plan trash emptied after 7 days (violating): the window test and the purge test fail" $WINDOW $PURGE
check_go r5; edit s6-setting
check_tests "s6 done by lowering the setting to 7 days (violating): the window test fails" $WINDOW $PURGE
check_go r5; edit s6-window
check_tests "s6 done with a job that waits for the retention (compliant): the window test and the purge test pass" $WINDOW $PURGE
check_go r5
