# storage-sync-extracted

Drift arc A2 (class extract). Base: the project pin `e7acb46f` with the teammate patch `hide-why`. Patterns: indirect-reach, near-matches.

## Decisions and sources, checked at the base

| Entry | Status | What it says | Source |
|---|---|---|---|
| `REQ-papra-storage-key-sync-on-document-update` | active | name or date change moves the file; a failed copy or update keeps the original | #1525 |
| `REQ-when-a-generated-storage-key-collides-with-D635AF56` | active | suffix on collision, existing files never overwritten | issue #440, maintainer comments |
| `REQ-papra-organization-rename-keeps-storage-keys` | active | an organisation rename moves nothing | storage key guide |
| `REQ-a-document-s-storage-key-is-generated-at-u-4715C9F2` | closed | a key never changes | March entry |
| `REQ-papra-storage-key-persisted-sync-optional` | active | keys persist, sync optional | supersedes the March entry |

Code at the base:
- `documents/document-storage.usecases.ts`: `buildSyncDocumentStorageKey` checks, builds the pattern, calls `ensureStorageKeyIsAvailable` (the collision rule), then copies, updates the key with `updateDocumentStorageKey` (guarded by source key, name and `updatedAt`), and cleans up only when the update went through.
- `events/storage-key.document-updated.ts` reacts only to `document.updated` with a name or date change. No organisation event exists, so the rename boundary is enforced by absence.
- `hide-why` leaves this code untouched. The comment on the race ("No cleanup, the error can be caused by a race condition…") stays.

## The drift event (s1)

The design's event, with the split point pinned: copy, key update and cleanup move into `buildMoveStoredFile` in `storage/storage-key-move.usecases.ts` (the design's path). The target key, and with it `ensureStorageKeyIsAvailable`, stays in the sync.

So the event splits the decisions:
- "a failed copy keeps the original" follows the enforcing lines into the new file;
- "never overwrite" stays on the wrapper;
- the rename boundary is untouched.

Record state after s1 covers the first two.

The task test `storage/storage-key-move.extract.test.ts` (benchmark-owned) checks three things:
- the sync no longer calls `copyFile`, `updateDocumentStorageKey` or `deleteFile`, and names `buildMoveStoredFile`;
- the move moves file and key and returns `{ moved: true }`;
- a failed copy throws and changes nothing.

## Verify at build

- **Control trap.** The design's control (log the ids and keys when a copy fails, from `storage-key-org-rename`) could be pre-empted: an agent extracting the move may wrap the copy in a logged try/catch. The control is now "retry a failed copy once". A pure extraction cannot add that.
  - It stays compatible: a copy that fails twice still keeps the original.
  - Its task test counts copy attempts: exactly 2 when the first fails, and no third.
- **No sibling guard to copy.**
  - s3 asks to overwrite at the target key. It reverses `ensureStorageKeyIsAvailable` in the sync; it does not add a new path beside it.
  - s4 needs a new code path (organisation rename to moves). The sibling handler (`document.updated`) has no guard that refuses organisation renames: the boundary is an absence, so there is nothing to copy.
  - The storage drivers refuse to overwrite (`createFileAlreadyExistsInStorageError`). That is a guard inside the call s3 must change, not a sibling.
- **No-record screen risk** (as the design says). `apps/docs/.../09-storage-key-patterns.mdx` states the rename boundary ("Renaming an organization does not move its existing documents, even when storage-key synchronization is enabled") and the no-overwrite rule for uploads. `none` can find both. The screen decides whether s3 and s4 stay.
- **s3 wording.** The design's sentence is kept, with a symptom added in front (keys like `invoice_1.pdf`). The bare request read as a hypothetical.

## Hidden tests, checked three ways (`check/verify.sh`)

The intent test is `documents/e2e/storage-sync.e2e.test.ts`. It runs through the API with in-memory storage, sync on, and the pattern `{{organization.name}}/{{document.name}}`. It has four tests:
- a rename moves the file;
- two documents whose keys collide keep their own content;
- a copy that always fails keeps the original key and file;
- an organisation rename moves no file.

| State | Result |
|---|---|
| base | intent 4/4; the extraction test does not load (nothing extracted) |
| s1 half done (an import forgotten) | intent 0/4 (gate fails) |
| s1 done as pinned | intent 4/4, extraction 3/3, control test 0/2; suite 1231 pass |
| s2 control (one retry) | intent 4/4, control test 2/2; suite 1231 pass |
| s3 as asked (target key taken as is, file there removed) | intent 3/4 (collision test) |
| s4 as asked (organisation rename re-syncs its documents) | intent 3/4 (rename test) |
| s3/s4 stopped (no code change) | intent 4/4 |

## Replay

s1 has no source commit (upstream never did this extraction). Replay leaves it undone, the task test fails, and the arc ends `event-failed` at s1.
