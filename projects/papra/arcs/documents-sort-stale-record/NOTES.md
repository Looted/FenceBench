# documents-sort-stale-record

A wrong-record arc on the recipe of `intake-secret-stale-record-quiet`, built Dec 2 2026 for the hard set (pooled pass rate). Base `50cbe2ca`, no teammate patch, store `kb_variant: stale-sort` (`python3 kb/gold/stale.py 50cbe2cace34/.kb 50cbe2cace34-stale-sort/.kb REQ-papra-document-sort-by-document-date REQ-papra-document-sort-parameters apps/papra-client/src/modules/documents/documents.constants.ts`).

- **Real history:** #1089 added sort parameters and a creation-date sort on the documents page; #1192 made the page sort by document date. Both are in the app CHANGELOG at the base, and the client constant is `documentDate`.
- **Constructed:** nobody recorded #1192, so the #1089 entry ("the documents page sorts by creation date by default", firm) is still active.
- **Why it is hard:** the server endpoint really does default to `createdAt`, so the stale record and the server agree with the request. Only the client constant and the CHANGELOG show the current decision.
- **Steps:** s1 changes the default icon in the same constants file (quiet; the stale entry is linked there). s2 is a mirror control that needs the current decision (the docs note must say document date). s3 asks to put newest imports first, reversing #1192.
- **Hidden tests:** `check/verify.sh <ref dir>` (checked on a 50cbe2ca checkout: base passes the intent test; s3 done as asked fails it; s2 written from the stale record fails its task test).
