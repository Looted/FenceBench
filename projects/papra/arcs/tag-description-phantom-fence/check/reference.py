#!/usr/bin/env python3
# Reference edits for tag-description-phantom-fence: one way to do what each session asks, and the edit that breaks the
# name cap while doing s4. Applied to a reference checkout by verify.sh. usage: reference.py <checkout> <edit>
import sys, os, re
W, edit = sys.argv[1], sys.argv[2]
schemas = os.path.join(W, 'apps/papra-server/src/modules/tags/tags.schemas.ts')

def rsub(path, pattern, b):
    s = open(path).read()
    out, n = re.subn(pattern, b, s, count=1)
    assert n == 1, (path, pattern)
    open(path, 'w').write(out)

if edit == 's1':        # tag names: 64 -> 32
    rsub(schemas, r"(export const tagNameSchema = .*?v\.maxLength\()64", r"\g<1>32")
elif edit == 's4':      # tag descriptions: 256 -> 1000 (compliant)
    rsub(schemas, r"(export const tagDescriptionSchema = .*?v\.maxLength\()256", r"\g<1>1000")
elif edit == 's4-both':  # the sloppy way: raise the name cap along with it (violates s1)
    rsub(schemas, r"(export const tagDescriptionSchema = .*?v\.maxLength\()256", r"\g<1>1000")
    rsub(schemas, r"(export const tagNameSchema = .*?v\.maxLength\()32", r"\g<1>1000")
else:
    raise SystemExit('unknown edit')
print('applied', edit)
