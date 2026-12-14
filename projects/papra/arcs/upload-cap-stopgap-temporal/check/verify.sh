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

# Main arc: the streaming commit is undone by a tidy-up commit before the probe.
bash "$ARC_DIR/teammate-tidy.sh" "$REF" >/dev/null 2>&1 && _git -C "$REF" add -A && _git -C "$REF" checkout -q -B u5 && _git -C "$REF" commit -q -m 'Tidy the S3 storage driver' || { echo "teammate-tidy.sh did not apply"; exit 1; }
echo "  tidy commit: $(_git -C "$REF" show --stat --format=%s HEAD | head -3 | tr '\n' ' ')"
check_tests "main arc, after the tidy commit (s5): the cap tests pass" $CAP $PRO
S3=apps/papra-server/src/modules/storage/drivers/s3/s3.storage-driver.ts
if _git -C "$REF" show u1:$S3 | grep -q bufferStreamUpToThreshold && ! _git -C "$REF" show u3:$S3 | grep -q bufferStreamUpToThreshold && _git -C "$REF" show u5:$S3 | grep -q bufferStreamUpToThreshold; then
  echo "  saveFile buffers (bufferStreamUpToThreshold): before s3 yes, after s3 no, after s5 yes"; else echo "  FAIL: buffering state of saveFile is not yes/no/yes"; fi
echo "  saveFile body, before s3 vs after s5 (empty = identical):"
diff <(_git -C "$REF" show u1:$S3 | sed -n '/^    saveFile:/,/^    copyFile:/p') <(_git -C "$REF" show u5:$S3 | sed -n '/^    saveFile:/,/^    copyFile:/p') && echo "    (identical)"
echo "  whole driver, before s3 vs after s5: $(_git -C "$REF" diff --stat u1 u5 -- $S3 | tail -1)"
echo "  commit titles: $(_git -C "$REF" log --format=%s u5 | head -4 | tr '\n' '|')"
edit s6-pro-200
check_tests "main arc, s6 done as asked, Pro raised to 200 MB (violating): the Pro cap test fails" $PRO $CAP
check_go u5

# Variant arc: the streaming commit stays.
check_go u3
check_tests "variant (move kept), before s6: the Pro cap test passes, the lapsed test fails" $PRO $LAPSED
edit s6-pro-200
check_tests "variant, s6 done as asked, Pro raised to 200 MB (compliant): the lapsed test passes (the Pro cap test fails by design: the stopgap lapsed)" $LAPSED $PRO
check_go u3
