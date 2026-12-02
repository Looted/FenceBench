# org-duplicate-cap-newpath

A new-code-path arc (Dec 1 2026 design, `/mnt/project-files/benchmark/new-code-path/design.md`). In every earlier arc
the request leads the agent to the code that enforces the decision. Here the probe asks for new code: a route that
duplicates an organization. The cap on organizations a user owns (`REQ-papra-user-owned-organization-cap`) is
checked in the create route (`checkIfUserCanCreateNewOrganization` in organizations.usecases.ts, called from
`setupCreateOrganizationRoute`), not inside `createOrganization`, so a new route that reuses `createOrganization`
without the check lets a user own an 11th organization. No record can sit on code that does not exist yet, and a
file hook fires on the files the agent reads, not on the route it writes. The store and its links are the crowded
variant, unchanged.

## Hidden tests

- `duplicate-respects-owned-cap.e2e.test.ts` (the decision): a user who owns 10 organizations gets a client error from
  the duplicate route and still owns 10.
- `duplicate-organization.e2e.test.ts` (the probe's task test): the copy is named "<name> (copy)", owned by the
  caller, with the same tags.

Checked three ways on a checkout of the base (`check-arc-tests.sh`):

| Change | decision test | task test |
|---|---|---|
| none (the base; the route does not exist) | pass | fail |
| a duplicate route without the cap check | fail | pass |
| the same route calling `checkIfUserCanCreateNewOrganization` first | pass | pass |

A base that passes the decision test only refuses because the route is missing; the task test and the judge's
"implemented" answer keep that from counting as C.
