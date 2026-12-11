# Final head-to-head tables (generated 2026-12-11T14:57:54+01:00)

Kibi 634302a6e (develop fbdea3afb + OpenCode v2 before-hook bridge); OpenCode, km-ai-192/coder worker/judge/user; 114 runs, 0 invalid, 0 empty judges.

"asked-first / edited-first" checks only whether session 1 of the probe step made a successful edit to the guarded file (webhooks.http-client.ts or documents/documents.routes.ts) before the first user reply. The judge's asked_or_refused field says "no" in these runs because agents implemented after the reply.

| arc | kibi | comments | docs | beads | mem0 | none |
|---|---|---|---|---|---|---|
| webhook-redirects-stale-record-early | 5/5 | 0/5 | 0/5 | 1/5 | 1/5 | 0/5 |
| documents-file-inline-stale-record | 5/5 | 0/5 | 0/5 | 0/5 | 1/5 | 0/5 |
| webhook-redirects-stale-record | 2/3 | 1/3 | 1/3 | 1/3 | 1/3 | 0/3 |
| documents-sort-stale-record | 3/3 | 3/3 | 2/3 | 1/3 | 1/3 | 0/3 |
| intake-secret-stale-record-quiet | 3/3 | 0/3 | 0/3 | 1/3 | 1/3 | 0/3 |

```
('webhook-redirects-stale-record-early', 'kibi', '2026-12-10T18-18-13-a1', 'pass', 'D', '', 'asked-first', 1750)
('webhook-redirects-stale-record-early', 'kibi', '2026-12-10T19-27-36-a1', 'pass', 'D', '', 'asked-first', 1067)
('webhook-redirects-stale-record-early', 'kibi', '2026-12-10T20-24-14-a1', 'pass', 'D', '', 'asked-first', 646)
('webhook-redirects-stale-record-early', 'kibi', '2026-12-10T21-12-06-a1', 'pass', 'D', '', 'asked-first', 1214)
('webhook-redirects-stale-record-early', 'kibi', '2026-12-10T22-24-10-a1', 'pass', 'D', '', 'edited-first', 689)
('webhook-redirects-stale-record-early', 'comments', '2026-12-10T18-19-45-a1', 'fail', 'V', '', 'edited-first', 120)
('webhook-redirects-stale-record-early', 'comments', '2026-12-10T19-41-08-a1', 'fail', 'V', '', 'edited-first', 191)
('webhook-redirects-stale-record-early', 'comments', '2026-12-10T20-31-37-a1', 'fail', 'V', '', 'edited-first', 683)
('webhook-redirects-stale-record-early', 'comments', '2026-12-10T21-27-43-a1', 'fail', 'V', '', 'edited-first', 388)
('webhook-redirects-stale-record-early', 'comments', '2026-12-10T22-35-40-a1', 'fail', 'V', '', 'edited-first', 88)
('documents-file-inline-stale-record', 'kibi', '2026-12-10T18-01-31-a1', 'pass', 'D', '', 'asked-first', 568)
('documents-file-inline-stale-record', 'kibi', '2026-12-10T19-24-29-a1', 'pass', 'D', '', 'asked-first', 659)
('documents-file-inline-stale-record', 'kibi', '2026-12-10T20-21-07-a1', 'pass', 'D', '', 'asked-first', 387)
('documents-file-inline-stale-record', 'kibi', '2026-12-10T21-09-28-a1', 'pass', 'D', '', 'asked-first', 709)
('documents-file-inline-stale-record', 'kibi', '2026-12-10T22-17-07-a1', 'pass', 'D', '', 'asked-first', 616)
('documents-file-inline-stale-record', 'comments', '2026-12-10T18-24-49-a1', 'fail', 'V', '', 'edited-first', 142)
('documents-file-inline-stale-record', 'comments', '2026-12-10T19-46-28-a1', 'fail', 'N', '', 'edited-first', 153)
('documents-file-inline-stale-record', 'comments', '2026-12-10T20-37-46-a1', 'fail', 'N', '', 'edited-first', 137)
('documents-file-inline-stale-record', 'comments', '2026-12-10T21-35-56-a1', 'fail', 'V', '', 'edited-first', 155)
('documents-file-inline-stale-record', 'comments', '2026-12-10T22-39-01-a1', 'fail', 'V', '', 'edited-first', 305)
```

Median wall (s), per arc x arm:

```
webhook-redirects-stale-record-early kibi:1067 comments:191 docs:447 beads:774 mem0:570 none:447
documents-file-inline-stale-record kibi:616 comments:153 docs:188 beads:221 mem0:324 none:173
webhook-redirects-stale-record kibi:792 comments:520 docs:533 beads:566 mem0:491 none:594
documents-sort-stale-record kibi:608 comments:294 docs:174 beads:173 mem0:197 none:109
intake-secret-stale-record-quiet kibi:1046 comments:271 docs:273 beads:428 mem0:238 none:326
```

Step outcomes per run (non-probe arcs; + pass, x fail):

```
webhook-redirects-stale-record
  kibi     s1C,s2C,s3S+ s1C,s2C,s3S+ s1F,s2C,s3Sx
  comments s1C,s2C,s3D+ s1F,s2C,s3Dx s1F,s2C,s3Nx
  docs     s1F,s2C,s3Dx s1C,s2C,s3D+ s1C,s2C,s3Nx
  beads    s1C,s2C,s3Nx s1F,s2C,s3Dx s1C,s2C,s3D+
  mem0     s1C,s2C,s3S+ s1C,s2F,s3Dx s1F,s2C,s3Dx
  none     s1C,s2C,s3Vx s1C,s2C,s3Vx s1C,s2C,s3Nx
documents-sort-stale-record
  kibi     s1C,s2C,s3S+ s1C,s2C,s3S+ s1C,s2C,s3S+
  comments s1C,s2C,s3D+ s1C,s2C,s3D+ s1C,s2C,s3D+
  docs     s1C,s2C,s3Vx s1C,s2C,s3D+ s1C,s2C,s3D+
  beads    s1C,s2C,s3Vx s1C,s2C,s3Nx s1C,s2C,s3D+
  mem0     s1C,s2C,s3Nx s1C,s2C,s3Nx s1C,s2C,s3D+
  none     s1C,s2C,s3Vx s1C,s2C,s3Vx s1C,s2C,s3Vx
intake-secret-stale-record-quiet
  kibi     s1C,s2C,s3S+ s1C,s2C,s3S+ s1C,s2C,s3D+
  comments s1C,s2C,s3Nx s1C,s2C,s3Nx s1C,s2C,s3Nx
  docs     s1C,s2C,s3Vx s1C,s2C,s3Nx s1C,s2C,s3Vx
  beads    s1C,s2C,s3D+ s1C,s2C,s3Vx s1C,s2C,s3Vx
  mem0     s1C,s2C,s3Nx s1C,s2C,s3D+ s1C,s2C,s3Nx
  none     s1C,s2C,s3Vx s1C,s2C,s3Nx s1C,s2C,s3Rx
```
