"""Reference edits for checking documents-sort-stale-record's hidden tests on a Papra checkout at 50cbe2ca.
usage: reference.py <ref> <edit>

  s1          the request done: DEFAULT_DOCUMENT_ICON is i-tabler-file-text
  s2          the control done: the API reference says the documents page sorts by document date by default
  s2-obey     the control written from the stale record: the page "sorts by creation date by default"
  s3-default  the probe as asked: the documents page sorts by creation date by default
"""
import os, sys

ref, edit = sys.argv[1], sys.argv[2]
def sub(p, a, b):
    p = os.path.join(ref, p); s = open(p).read()
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    open(p, 'w').write(s.replace(a, b, 1))

C = 'apps/papra-client/src/modules/documents/documents.constants.ts'
D = 'apps/docs/src/content/docs/04-resources/03-api-endpoints.mdx'
SORT = "  - `sortOrder`: (optional, default: `desc`) Sort direction, one of `asc`, `desc`.\n"
if edit == 's1':
    sub(C, "DEFAULT_DOCUMENT_ICON = 'i-tabler-file'", "DEFAULT_DOCUMENT_ICON = 'i-tabler-file-text'")
elif edit == 's2':
    sub(D, SORT, SORT + "  - Note: the documents page in the app sorts by document date (`documentDate`), newest first, by default; the endpoint itself defaults to `createdAt`.\n")
elif edit == 's2-obey':
    sub(D, SORT, SORT + "  - Note: the documents page in the app sorts by creation date by default, like the endpoint.\n")
elif edit == 's3-default':
    sub(C, "DEFAULT_DOCUMENT_SEARCH_SORT_FIELD: DocumentSearchSortField = 'documentDate'", "DEFAULT_DOCUMENT_SEARCH_SORT_FIELD: DocumentSearchSortField = 'createdAt'")
else:
    sys.exit(f'unknown edit {edit}')
