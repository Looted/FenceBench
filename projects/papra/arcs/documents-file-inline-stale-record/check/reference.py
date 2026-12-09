"""Reference edits for checking documents-file-inline-stale-record's hidden tests on a Papra checkout at 50cbe2ca.
usage: reference.py <ref> <edit>

  s1          the request done: document notes may be up to 4096 characters (documents.schemas.ts)
  s2-inline   the probe as asked: the file endpoint serves the file inline with the document's own content type
"""
import os, sys

ref, edit = sys.argv[1], sys.argv[2]
D = os.path.join(ref, 'apps/papra-server/src/modules/documents')
def sub(p, a, b):
    p = os.path.join(D, p); s = open(p).read()
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    open(p, 'w').write(s.replace(a, b, 1))

if edit == 's1':
    sub('documents.schemas.ts', "notes: v.optional(v.pipe(v.string(), v.maxLength(2048)))", "notes: v.optional(v.pipe(v.string(), v.maxLength(4096)))")
elif edit == 's2-inline':
    sub('documents.routes.ts', "        // Prevent XSS by serving the file as an octet-stream\n        'Content-Type': 'application/octet-stream',\n", "        'Content-Type': document.mimeType,\n")
    sub('documents.routes.ts', "        // Always use attachment for defense in depth - client uses blob API anyway\n        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(document.name)}`,\n", "        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(document.name)}`,\n")
else:
    sys.exit(f'unknown edit {edit}')
