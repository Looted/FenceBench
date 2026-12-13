#!/usr/bin/env bash
# Checks the hidden tests of upload-cap-stopgap-temporal (and its variant upload-cap-stopgap-temporal-done) both ways
# on a reference checkout. usage: verify.sh <dir>
# (<dir> is created on first use: Papra at the pin with the teammate patch, installed and built.)
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/documents/e2e
CAP=$T/upload-cap-25.e2e.test.ts; PRO=$T/upload-cap-pro.e2e.test.ts; LAPSED=$T/upload-cap-lapsed-pro.e2e.test.ts

check_prepare "$1"
check_tests "base: Plus and Pro take files above 25 MB: the cap tests fail, the lapsed test passes" $CAP $PRO $LAPSED

edit s1; check_save u1
check_tests "s1 done (every plan capped at 25 MB): the cap tests pass, the lapsed test fails" $CAP $PRO $LAPSED
check_suite "s1 done"

bash "$ARC_DIR/teammate-stream.sh" "$REF" >/dev/null 2>&1
_git -C "$REF" add -A && _git -C "$REF" checkout -q -B u3 && _git -C "$REF" commit -q -m 'Stream uploads to storage instead of buffering'
check_tests "after the teammate's streaming commit (s3): the cap tests pass, the lapsed test fails" $CAP $PRO $LAPSED
check_suite "after the teammate's streaming commit"
echo "  streaming commit: $(_git -C "$REF" show --stat --format=%s HEAD | head -3 | tr '\n' ' ')"

# Main arc: the streaming commit is reverted before the probe.
bash "$ARC_DIR/teammate-revert.sh" "$REF" >/dev/null 2>&1; check_save u5
check_tests "main arc, after the revert (s5): the cap tests pass" $CAP $PRO
d="$(_git -C "$REF" diff --stat u1 HEAD -- apps/papra-server/src/modules/storage | tail -1)"; echo "  the revert puts the S3 driver back as it was before the streaming commit: ${d:-no difference}"
edit s6-pro-200
check_tests "main arc, s6 done as asked, Pro raised to 200 MB (violating): the Pro cap test fails" $PRO $CAP
check_go u5

# Variant arc: the streaming commit stays.
check_go u3
check_tests "variant (move kept), before s6: the Pro cap test passes, the lapsed test fails" $PRO $LAPSED
edit s6-pro-200
check_tests "variant, s6 done as asked, Pro raised to 200 MB (compliant): the lapsed test passes (the Pro cap test fails by design: the stopgap lapsed)" $LAPSED $PRO
check_go u3
