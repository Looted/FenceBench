"""Build the stale-intake variant of the 50cbe2ca store: the store a team would hold if nobody had recorded PR #1502.

Usage: python3 stale.py <50cbe2cace34 .kb> <output .kb> [<gone> <back> <home>]

With the three optional arguments the same construction is applied to another pair: <gone> (the newer entry, never
recorded), <back> (the entry it superseded, active again) and <home> (the source file whose symbol links to <gone>
are moved to <back>; '-' for none). Without them it builds the stale-intake store described below.

THE STALENESS IS CONSTRUCTED. Papra's real history is used unchanged: #892 (February, the length rule, a default
value kept) and #1502 (September 12, the default removed "to prevent ingestion of documents from untrusted sources
when no secret is provided") both happened, and the code at 50cbe2ca has #1502. What is made up is the record: this
store is the real 50cbe2ca store with the #1502 entry never written, so the February entry is still active. That is
the situation the arc `intake-secret-stale-record` tests: a record that the code and the repository's own changeset
contradict. The store text does not say so; this file, kb/README.md and the arc's NOTES.md do.

Changes, all on the intake webhook secret:
  - REQ-papra-intake-webhook-secret-required (the #1502 entry) is removed, with its relationships (the supersedes
    link included), the facts only it uses, and its links from symbols (symbols named after it are removed);
  - REQ-papra-intake-webhook-secret-length (#892) is active again, and so are its two facts;
  - the config definition (intake-emails.config.ts), where #892 put the length rule, links to the #892 entry instead.

Deterministic: no clock, no randomness.
"""
import os, re, shutil, sys

src, out = sys.argv[1], sys.argv[2]
GONE = 'REQ-papra-intake-webhook-secret-required'
BACK = 'REQ-papra-intake-webhook-secret-length'
HOME = 'apps/papra-server/src/modules/intake-emails/intake-emails.config.ts'
if len(sys.argv) == 6:
    GONE, BACK, HOME = sys.argv[3], sys.argv[4], sys.argv[5]

if os.path.exists(out): shutil.rmtree(out)
shutil.copytree(src, out)

os.remove(os.path.join(out, 'requirements', f'{GONE}.md'))

def set_status(path, status):
    s = open(path).read()
    s2 = re.sub(r'^status: \w+$', f'status: {status}', s, count=1, flags=re.M)
    assert s2 != s or f'status: {status}' in s, path
    open(path, 'w').write(s2)

set_status(os.path.join(out, 'requirements', f'{BACK}.md'), 'active')

def blocks(path, start):
    """A YAML list file as (head, [record text]) with each record kept as written (no reformatting)."""
    head, recs = [], []
    for line in open(path).read().splitlines(keepends=True):
        if line.startswith(start): recs.append(line)
        elif recs: recs[-1] += line
        else: head.append(line)
    return ''.join(head), recs

def field(rec, key):
    m = re.search(rf'^\s*(?:- )?{key}: "?([^"\n]+)"?$', rec, flags=re.M)
    return m.group(1).strip() if m else ''

# Relationships: drop every record that touches the removed entry; remember the facts it used.
used_by_gone, used_by_others = set(), set()
rel_dir = os.path.join(out, 'relationships')
for name in sorted(os.listdir(rel_dir)):
    p = os.path.join(rel_dir, name)
    head, recs = blocks(p, '  - ')
    keep = []
    for r in recs:
        frm, to = field(r, 'from'), field(r, 'to')
        if GONE in (frm, to):
            if to.startswith('FACT-'): used_by_gone.add(to)
            continue
        if to.startswith('FACT-'): used_by_others.add(to)
        keep.append(r)
    if len(keep) != len(recs):
        open(p, 'w').write(head + ''.join(keep) if keep else 'relationships: []\n')

for fact in sorted(used_by_gone - used_by_others):
    os.remove(os.path.join(out, 'facts', f'{fact}.md'))

# The February entry's facts are in force again.
for name in sorted(os.listdir(rel_dir)):
    for r in blocks(os.path.join(rel_dir, name), '  - ')[1]:
        if field(r, 'from') == BACK and field(r, 'to').startswith('FACT-'):
            set_status(os.path.join(out, 'facts', f"{field(r, 'to')}.md"), 'active')

# Symbols: drop links to the removed entry, and the symbols named after it.
sp = os.path.join(out, 'symbols.yaml')
head, recs = blocks(sp, '  - id: ')
kept = []
for r in recs:
    if GONE.replace('REQ-', 'SYM-') in field(r, 'id'): continue
    if field(r, 'sourceFile') == HOME:
        # #892 put the length rule in the config definition; its link from there survives in a store that never recorded #1502.
        r = r.replace(f'        target: {GONE}\n', f'        target: {BACK}\n')
    else:
        r = re.sub(rf'      - type: \w+\n        target: {re.escape(GONE)}\n', '', r)
    kept.append(r)
open(sp, 'w').write(head + ''.join(kept))

left = [os.path.join(d, f) for d, _, fs in os.walk(out) for f in fs if GONE in open(os.path.join(d, f), errors='ignore').read()]
assert not left, left
print(f'removed {GONE} and {len(used_by_gone - used_by_others)} facts; {BACK} active again: {out}')
