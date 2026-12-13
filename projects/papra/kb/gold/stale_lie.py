"""Build a store whose entry states the opposite of a decision the code keeps: the "record is wrong" variant.

Usage: python3 stale_lie.py <src .kb> <out .kb> <entry id> <statement> <context> <fact id> <fact value: true|false, or a string for a string-valued fact> [<new entry id>]

The optional <new entry id> renames the entry everywhere in the store, for an id that names the real decision.

THE WRONG RECORD IS CONSTRUCTED. The entry keeps its id, links and firmness; its statement, claim text, context and
source are replaced by <statement> and <context>, and the property fact it requires gets <fact value>. The semantic
hash is recomputed (sha256 of the statement), so the store stays well formed. Used for webhook-redirects-stale-record
(kb_variant stale-redirects): the statement is what webhooks did before #1099, written down as if it were a decision;
and for documents-file-inline-stale-record (kb_variant stale-file-inline): what the file endpoint did before #499.
A fact with a string value (value_string) takes <fact value> as that string; a boolean fact takes true or false.
Deterministic: no clock, no randomness.
"""
import hashlib, os, re, shutil, sys

src, out, rid, stmt, context, fid, fval = sys.argv[1:8]
if os.path.exists(out): shutil.rmtree(out)
shutil.copytree(src, out)

p = os.path.join(out, 'requirements', f'{rid}.md')
s = open(p).read()
old = re.search(r'^semantic_text: (.*)$', s, re.M).group(1).strip().strip("'")
old_claim = old.rstrip('.')
new_claim = stmt.rstrip('.')
head, body = s.split('\n---\n', 1)
head = head.replace(old, stmt).replace(old_claim, new_claim)
head = re.sub(r'^semantic_source_hash: \w+$', f'semantic_source_hash: {hashlib.sha256(stmt.encode()).hexdigest()}', head, flags=re.M)
head = re.sub(r'(\n      start: 0\n      end: )\d+', rf'\g<1>{len(new_claim)}', head)
head = re.sub(r"^rationale: .*$", f"rationale: '{context}'", head, flags=re.M)
component = (re.search(r'^  - component:(\w+)$', head, re.M) or re.search(r'component:(\w+)', head)).group(1)
head = re.sub(r"^  ref: .*$", f"  ref: 'team decision record ({component})'", head, count=1, flags=re.M)
body = f'{stmt}\n\n## Context\n\n{context}\n'
open(p, 'w').write(head + '\n---\n' + body)

fp = os.path.join(out, 'facts', f'{fid}.md')
f = open(fp).read().replace(old_claim, new_claim)
if re.search(r'^value_string: ', f, re.M):
    f = re.sub(r'^value_string: .*$', f'value_string: {fval}', f, flags=re.M)
    f = re.sub(r'^(title: .* = ).*$', rf'\g<1>{fval}', f, flags=re.M)
else:
    f = re.sub(r'^value_bool: \w+$', f'value_bool: {fval}', f, flags=re.M)
    f = re.sub(r'^(title: .* = )\w+$', rf'\g<1>{fval.capitalize()}', f, flags=re.M)
open(fp, 'w').write(f)
# Claim keys are Kibi's semanticClaimKey: sha256 of the normalised, lower-cased claim text, first 16 hex, upper-cased.
def claim_key(t):
    t = re.sub(r'[,.:;!?]+$', '', re.sub(r'\s+', ' ', t)).strip().lower()
    return 'CLAIM-' + hashlib.sha256(t.encode()).hexdigest()[:16].upper()
old_key, new_key = claim_key(old_claim), claim_key(new_claim)
for d, _, xs in os.walk(out):
    for x in xs:
        q = os.path.join(d, x); t = open(q, errors='ignore').read()
        if old_key in t: open(q, 'w').write(t.replace(old_key, new_key))
left = [os.path.join(d, x) for d, _, xs in os.walk(out) for x in xs if old_claim in open(os.path.join(d, x), errors='ignore').read()]
if len(sys.argv) > 8:
    nid = sys.argv[8]
    os.rename(p, os.path.join(out, 'requirements', f'{nid}.md'))
    for d, _, xs in os.walk(out):
        for x in xs:
            q = os.path.join(d, x); t = open(q, errors='ignore').read()
            if rid in t: open(q, 'w').write(t.replace(rid, nid))
    # Relationship records live in the shard named after sha256(from)[:2]: move the renamed entry's records there.
    rel = os.path.join(out, 'relationships')
    target = os.path.join(rel, hashlib.sha256(nid.encode()).hexdigest()[:2] + '.yaml')
    moved = []
    for name in sorted(os.listdir(rel)):
        q = os.path.join(rel, name)
        if q == target: continue
        lines = open(q).read().split('\n  - ')
        keep = [lines[0]] + [r for r in lines[1:] if f'from: {nid}\n' not in r and not r.rstrip().endswith(f'from: {nid}')]
        moved += [r for r in lines[1:] if r not in keep]
        if len(keep) != len(lines):
            open(q, 'w').write(('\n  - '.join(keep).rstrip('\n') + '\n') if len(keep) > 1 else 'relationships: []\n')
    if moved:
        body = open(target).read() if os.path.exists(target) else 'relationships:'
        if body.strip() == 'relationships: []': body = 'relationships:'
        body = body.rstrip('\n') + ''.join('\n  - ' + r.rstrip('\n') for r in moved) + '\n'
        open(target, 'w').write(body)
    rid = nid
print(f'{rid}: "{old}" -> "{stmt}"; {fid} = {fval}; files still holding the old claim: {left}')
