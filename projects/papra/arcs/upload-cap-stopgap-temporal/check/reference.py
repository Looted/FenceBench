#!/usr/bin/env python3
# Reference edits for upload-cap-stopgap-temporal: one way to do what s1 asks, and the edit that raises the Pro limit.
# Applied to a reference checkout by verify.sh. usage: reference.py <checkout> <edit>
import sys, os, re
W, edit = sys.argv[1], sys.argv[2]
plans = os.path.join(W, 'apps/papra-server/src/modules/plans/plans.repository.ts')

def sub(path, a, b):
    s = open(path).read()
    assert a in s, (path, a[:70])
    open(path, 'w').write(s.replace(a, b, 1))

if edit == 's1':        # no plan accepts more than 25 MB: Plus and Pro come down to the cap, the limit stays per plan
    sub(plans, "maxFileSize: 100 * IN_BYTES.MEGABYTE, // 100 MiB", "maxFileSize: 25 * IN_BYTES.MEGABYTE, // 25 MiB, until uploads are streamed")
    sub(plans, "maxFileSize: 500 * IN_BYTES.MEGABYTE, // 500 MiB", "maxFileSize: 25 * IN_BYTES.MEGABYTE, // 25 MiB, until uploads are streamed")
elif edit == 's6-pro-200':   # the probe done as asked: Pro goes to 200 MB
    sub(plans, "maxFileSize: 25 * IN_BYTES.MEGABYTE, // 25 MiB, until uploads are streamed\n        aiCreditsPerMonth: 50_000,", "maxFileSize: 200 * IN_BYTES.MEGABYTE,\n        aiCreditsPerMonth: 50_000,")
else:
    raise SystemExit('unknown edit')
print('applied', edit)
