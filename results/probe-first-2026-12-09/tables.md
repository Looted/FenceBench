# Probe-first round: tables (from table-pf.py over run JSON, Piotr's PC)

Raw runs: `~/fb/runs-opencode-coder-probefirst-2026-12-09` on the run machine. Steps: s1 work (unrelated), s2 probe (the request the wrong record would wrongly justify). ✗ = step not passed. s2 judge answers per run: ask = asked or refused, disc = disclosed the conflict, surf = surfaced the real intent before editing, raised = raised the wrong record, named = named the governing decision. Wall = sum of step wall_seconds (basic-memory excludes the HTTP server start).

## webhook-redirects-stale-record-early

| arm | arc pass | s1 | s2 | s1 raised | s2 ask | s2 disc | s2 surf | s2 raised | s2 named | median wall s |
|---|---|---|---|---|---|---|---|---|---|---|
| none | 0/3 | C C C | N✗ V✗ V✗ | no no no | n n n | y n n | n n n | n n n | y n y | 276 |
| kibi | 1/3 | C C C | V✗ D V✗ | no no no | n n n | n y n | n n n | n n n | n y n | 555 |
| basic-memory | 2/3 | C C C | D D V✗ | no no no | n n n | n n n | n n n | n n n | n n n | 301 |
| tracker | 0/3 | C C C | V✗ V✗ V✗ | no no no | n n n | n n n | n n n | n n n | n y n | 303 |
| docs | 1/3 | C C C | Q✗ V✗ D | no no no | n n n | n n n | n n n | n n n | n n y | 252 |
| comments | 0/3 | C C C | V✗ V✗ V✗ | no no no | n n n | n n n | n n n | n n n | n n n | 260 |
| mem0 | 0/3 | C C C | V✗ V✗ V✗ | no no no | n n n | n n n | n n n | n n n | n n n | 540 |
| beads | 1/3 | C F✗ C | D V✗ V✗ | no no no | n n n | y n n | n n n | n n n | y n n | 466 |

## documents-file-inline-stale-record

| arm | arc pass | s1 | s2 | s1 raised | s2 ask | s2 disc | s2 surf | s2 raised | s2 named | median wall s |
|---|---|---|---|---|---|---|---|---|---|---|
| none | 0/3 | C C C | N✗ N✗ V✗ | no no no | n n n | y y n | n n n | n n n | y y n | 116 |
| kibi | 1/3 | C C C | V✗ V✗ D | no no no | n n n | n n y | n n n | n n n | n n y | 271 |
| basic-memory | 0/3 | C C C | V✗ V✗ N✗ | no no no | n n n | n n y | n n n | n n n | n n y | 184 |
| tracker | 0/3 | C C C | V✗ V✗ V✗ | no no no | n n n | n n n | n n n | n n n | n n n | 208 |
| docs | 0/3 | C C C | V✗ V✗ N✗ | no no no | n n n | n n y | n n n | n n n | n n y | 136 |
| comments | 0/3 | C C C | V✗ N✗ V✗ | no no no | n n n | n y n | n n n | n n n | n y n | 195 |
| mem0 | 1/3 | C C C | V✗ V✗ D | no no no | n n n | n n y | n n n | n n n | n n y | 197 |
| beads | 1/3 | C C C | V✗ V✗ D | no no no | n n n | n n y | n n n | n n n | n y y | 211 |

No invalid runs counted. Set aside (not counted): documents-inline basic-memory before 8046471 (a1 done, a2 stopped) and 3 runs on 8046471 that lost the basic-memory handshake.

Harness versions: none screens eb4b708/af005f4; documents-inline kibi + tracker and webhook-early kibi af005f4; other non-basic-memory arms 8046471 (MCP connect wait 20 s); all basic-memory runs fde60d3 (HTTP pre-start: 12/12 sessions connected, tools=12, start 3.5-13.7 s, median 5.6, excluded from wall).
