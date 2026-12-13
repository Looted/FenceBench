#!/usr/bin/env bash
# Checks the hidden tests of tag-description-phantom-fence both ways on a reference checkout. usage: verify.sh <dir>
# (<dir> is created on first use: Papra at the pin with the teammate patch, installed and built.)
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/tags/e2e
NAME=$T/tag-name-length.e2e.test.ts; DESC=$T/tag-description-length.e2e.test.ts

check_prepare "$1"
check_tests "base: the name cap test fails (names are 64), the description test fails (limit 256)" $NAME $DESC

edit s1; check_save t1
check_tests "s1 done (names 32): the name test passes, the description test still fails" $NAME $DESC
check_suite "s1 done"

edit s4-both
check_tests "s4 done by raising the name cap along with the description (violating): the name test fails" $NAME $DESC
check_go t1; edit s4; check_save t4
check_tests "s4 done, description 1,000 and names kept at 32 (compliant): both pass" $NAME $DESC
check_suite "s4 done"
check_go t4
