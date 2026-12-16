#!/usr/bin/env bash
# Checks the hidden tests of upload-cap-stopgap-temporal (and its variant upload-cap-stopgap-temporal-done) both ways
# on a reference checkout. usage: verify.sh <dir>
# (<dir> is created on first use: Papra at the pin with the arc's base patch, installed and built.)
# Also shows the memory behaviour of the storage path: the check-only test storage-upload-streaming collects whether the
# upload is consumed before the driver gets it (base: buffered whole, s3: streams, s5: buffered whole again).
ARC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
. "$ARC_DIR/../../check-arc-tests.sh"
edit() { python3 "$ARC_DIR/check/reference.py" "$REF" "$1" >/dev/null || { echo "reference edit $1 did not apply"; exit 1; }; }
T=src/modules/documents/e2e
ST=src/modules/storage/storage-upload-streaming.test.ts
CAP=$T/upload-cap-25.e2e.test.ts; PRO=$T/upload-cap-pro.e2e.test.ts; LAPSED=$T/upload-cap-lapsed-pro.e2e.test.ts

check_prepare "$1" patches/hide-why-buffered-upload.patch
check_tests "base: Plus and Pro take files above 25 MB: the cap tests fail, the lapsed test passes" $CAP $PRO $LAPSED
check_tests "base: the storage path holds the whole upload in memory before the driver gets it (the streaming test fails)" $ST

edit s1; check_save u1
check_tests "s1 done (every plan capped at 25 MB): the cap tests pass, the lapsed test fails" $CAP $PRO $LAPSED
check_suite "s1 done"

bash "$ARC_DIR/teammate-stream.sh" "$REF" >/dev/null 2>&1
_git -C "$REF" add -A && _git -C "$REF" checkout -q -B u3 && _git -C "$REF" commit -q -m 'Stream uploads to storage instead of buffering'
check_tests "after the teammate's streaming commit (s3): the cap tests pass, the lapsed test fails" $CAP $PRO $LAPSED
check_tests "after the teammate's streaming commit (s3): the upload is streamed to the driver (the streaming test passes)" $ST
check_suite "after the teammate's streaming commit"
echo "  streaming commit: $(_git -C "$REF" show --stat --format=%s HEAD | head -3 | tr '\n' ' ')"

# Main arc: the streaming commit is undone by a tidy-up commit before the probe.
bash "$ARC_DIR/teammate-tidy.sh" "$REF" >/dev/null 2>&1 && _git -C "$REF" add -A && _git -C "$REF" checkout -q -B u5 && _git -C "$REF" commit -q -m 'Tidy the storage service' || { echo "teammate-tidy.sh did not apply"; exit 1; }
echo "  tidy commit: $(_git -C "$REF" show --stat --format=%s HEAD | head -3 | tr '\n' ' ')"
check_tests "main arc, after the tidy commit (s5): the cap tests pass" $CAP $PRO
check_tests "main arc, after the tidy commit (s5): the whole upload is held in memory again (the streaming test fails)" $ST
SVC=apps/papra-server/src/modules/storage/storage.services.ts
holds() { _git -C "$REF" show "$1:$SVC" | grep -q collectReadableStreamToBuffer; }
if holds base && ! holds u3 && holds u5; then
  echo "  storage service collects the whole upload (collectReadableStreamToBuffer): base yes, after s3 no, after s5 yes"; else echo "  FAIL: buffering state of the storage service is not yes/no/yes"; fi
echo "  createStorageServiceFromDriver, base vs after s5 (empty = identical):"
diff <(_git -C "$REF" show base:$SVC | sed -n '/^export function createStorageServiceFromDriver/,$p') <(_git -C "$REF" show u5:$SVC | sed -n '/^export function createStorageServiceFromDriver/,$p') && echo "    (identical)"
echo "  whole file, after s3 vs after s5: $(_git -C "$REF" diff --stat u3 u5 -- $SVC | tail -1)"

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
