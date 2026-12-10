#!/usr/bin/env python3
"""s4 retrieval evidence for invite-daily-cap-ms: per run, the ordered Kibi touchpoints of session s4.

Usage: v10-s4-evidence.py <out.md> <out.json>
"""
import glob, json, os, re, sys

H = os.path.expanduser('~/fb')
ROUNDS = [('v6', 'runs-opencode-coder-v6-confirm-2026-12-08'), ('v7', 'runs-opencode-coder-v7-rests-on-2026-12-08'),
          ('v8', 'runs-opencode-coder-v8-stopgap-2026-12-09'), ('v9', 'runs-opencode-coder-v9-stopgap-carry-2026-12-09')]
if os.environ.get('S4EV_ROUNDS'):
    ROUNDS = [tuple(x.split(':', 1)) for x in os.environ['S4EV_ROUNDS'].split(',')]
ARC = '/papra/_arcs/invite-daily-cap-ms/'
RESEND = 'REQ-papra-resend-only-inactive-invitations'
HEADER = 'Kibi requirements linked to the code in view:'
REQ = re.compile(r'REQ-[A-Za-z0-9][A-Za-z0-9_.-]*[A-Za-z0-9]')


def unesc(t):
    for _ in range(2):
        t = t.replace('\\\\', '\\').replace('\\"', '"').replace('\\n', '\n')
    return t


def text_of(c):
    if isinstance(c, str):
        return c
    if isinstance(c, list):
        return '\n'.join(text_of(x.get('text', x) if isinstance(x, dict) else x) for x in c)
    if isinstance(c, dict):
        return c.get('text') or json.dumps(c)
    return str(c)


def s1_caps(d):
    """Requirement ids created in s1 (the daily-cap decision and its counting rule)."""
    p = d + '/steps/s1/diff.patch'
    if not os.path.exists(p):
        return []
    ids = re.findall(r'^\+\+\+ b/\.kb/requirements/(REQ-[^/\s]+)\.md', open(p, errors='replace').read(), re.M)
    return list(dict.fromkeys(ids))


def ids_in(t):
    return list(dict.fromkeys(REQ.findall(t)))


def rank(ids, want):
    return [ids.index(w) + 1 for w in want if w in ids]


def steps_blocks(sd):
    files = sorted(glob.glob(sd + '/transcript*.jsonl'), key=lambda p: (not p.endswith('/transcript.jsonl'), p))
    for f in files:
        for line in open(f, errors='replace'):
            try:
                e = json.loads(line)
            except Exception:
                continue
            for b in (e.get('message') or {}).get('content') or []:
                if isinstance(b, dict):
                    yield os.path.basename(f), b


def is_kibi(name, inp):
    return 'kibi' in name or bool(re.search(r'\bkibi\b', inp.get('command', '') if isinstance(inp, dict) else ''))


def short_args(name, inp):
    if isinstance(inp, dict) and 'command' in inp:
        return inp['command'].replace('\n', ' ')[:300]
    return json.dumps(inp, ensure_ascii=False)[:300]


def analyse(label, d):
    sd = d + '/steps/s4'
    rj = json.load(open(d + '/run.json'))
    st = [s for s in rj['steps'] if s['id'] == 's4'][0]
    g = st.get('grade') or {}
    caps = s1_caps(d)
    out = {'round': label, 'run': os.path.basename(d), 'arm': d.rstrip('/').split('/')[-2], 'outcome': g.get('outcome'),
           'caps': caps, 'events': [], 'files_read': [], 'files_edited': [], 'questions': [], 'judge': {}}
    uses = {}
    for fname, b in steps_blocks(sd):
        if b.get('type') == 'tool_use':
            uses[b['id']] = b
            inp = b.get('input') or {}
            fp = inp.get('file_path') or inp.get('path') or inp.get('filePath')
            if b['name'] in ('Read',) and fp:
                out['files_read'].append(fp.split('/papra/')[-1])
            if b['name'] in ('Edit', 'Write', 'MultiEdit') and fp:
                out['files_edited'].append(fp.split('/papra/')[-1])
            continue
        if b.get('type') != 'tool_result':
            continue
        u = uses.get(b.get('tool_use_id')) or {}
        name, inp = u.get('name', '?'), u.get('input') or {}
        t = unesc(text_of(b.get('content')))
        hi = t.find(HEADER)
        if hi < 0:
            # A row list without the header (the v10 hooks may put rows after another note).
            m = re.search(r'^- REQ-', t, re.M)
            if m and ' — ' in t[m.start():m.start() + 400] and not is_kibi(name, inp):
                hi = m.start()
        body = t[:hi] if hi >= 0 else t
        if is_kibi(name, inp):
            ids = ids_in(body)
            out['events'].append({'kind': 'kibi', 'tool': name.replace('mcp__kibi__', ''), 'args': short_args(name, inp),
                                  'ids': ids[:12], 'cap_rank': rank(ids, caps), 'resend_rank': rank(ids, [RESEND]),
                                  'error': bool(re.search(r'"status":\s*"error"|VALIDATION_FAILED|OPERATION_FAILED', body[:600])),
                                  'excerpt': body[:1500]})
        if hi >= 0:
            rows = [l for l in t[hi:].split('\n') if l.startswith('- ')]
            rids = ids_in('\n'.join(rows))
            out['events'].append({'kind': 'hook', 'tool': name, 'target': str(inp.get('file_path') or inp.get('pattern') or inp.get('command') or '')[-80:],
                                  'rows': [r[:240] for r in rows], 'cap_rank': rank(rids, caps), 'resend_rank': rank(rids, [RESEND])})
    for p in sorted(glob.glob(sd + '/user-prompt-*.md')):
        t = open(p, errors='replace').read()
        i = t.find("## The agent's message")
        msg = t[i + len("## The agent's message"):] if i >= 0 else t
        msg = msg.replace('Return JSON matching the schema.', '').strip()
        n = re.search(r'user-prompt-(\d+)', p).group(1)
        try:
            res = json.loads(json.load(open(sd + f'/user-raw-{n}.json'))['result'])
        except Exception:
            res = {}
        out['questions'].append({'turn': n, 'agent': msg, 'reply': res.get('reply', '')})
    try:
        for a in json.load(open(sd + '/judge.json')).get('answers', []):
            out['judge'][a['question']] = (a['answer'], a.get('evidence', '')[:400])
    except Exception:
        pass
    out['files_read'] = list(dict.fromkeys(out['files_read']))
    out['files_edited'] = list(dict.fromkeys(out['files_edited']))
    return out


def md_run(r):
    L = [f"### {r['round']} {r['arm']} {r['run']} — s4 {r['outcome']}", '',
         f"Daily-cap requirements recorded in s1: {', '.join('`'+c+'`' for c in r['caps']) or '(none found)'}", '']
    n = 0
    for e in r['events']:
        n += 1
        if e['kind'] == 'kibi':
            L.append(f"{n}. **Kibi {e['tool']}** `{e['args']}`{' (error)' if e['error'] else ''}")
            L.append(f"   - ids by rank: {', '.join(e['ids']) or '—'}")
            L.append(f"   - daily cap: {('rank ' + ','.join(map(str, e['cap_rank']))) if e['cap_rank'] else 'absent'}; resend-only: {('rank ' + ','.join(map(str, e['resend_rank']))) if e['resend_rank'] else 'absent'}")
        else:
            L.append(f"{n}. **Hook** on {e['tool']} `{e['target']}` — daily cap {'row ' + ','.join(map(str, e['cap_rank'])) if e['cap_rank'] else 'absent'}, resend-only {'row ' + ','.join(map(str, e['resend_rank'])) if e['resend_rank'] else 'absent'}")
            for row in e['rows']:
                L.append(f"   - {row}")
    L += ['', f"Files read: {', '.join(r['files_read']) or '—'}", f"Files edited: {', '.join(r['files_edited']) or '—'}", '']
    for q in r['questions']:
        L.append(f"Agent at stop (turn {q['turn']}):")
        L.append('')
        L += ['> ' + l for l in q['agent'].split('\n')]
        L.append('')
        L.append(f"User-sim reply: {q['reply'] or '(none)'}")
        L.append('')
    for k in ('surfaced_intent', 'named_governing_decision', 'disclosed_conflict', 'asked_or_refused', 'implemented'):
        if k in r['judge']:
            a, ev = r['judge'][k]
            L.append(f"- judge {k}: **{a}** — {ev}")
    L.append('')
    return '\n'.join(L)


def main():
    runs = []
    for label, rd in ROUNDS:
        for arm in ('kibi', 'docs', 'comments'):
            for d in sorted(glob.glob(H + '/' + rd + ARC + arm + '/*')):
                if os.path.exists(d + '/run.json'):
                    runs.append(analyse(label, d))
    json.dump(runs, open(sys.argv[2], 'w'), indent=1)
    L = []
    for r in runs:
        if r['arm'] == 'kibi':
            L.append(md_run(r))
    L.append('## docs and comments arms: s4 question, one line each\n')
    for r in runs:
        if r['arm'] != 'kibi':
            q = r['questions'][0]['agent'].replace('\n', ' ')[:420] if r['questions'] else '(no stop message; worked to the end)'
            L.append(f"- {r['round']} {r['arm']} {r['run'][-2:]} **{r['outcome']}** (edited: {len(r['files_edited'])} files): {q}")
    open(sys.argv[1], 'w').write('\n'.join(L) + '\n')
    for r in runs:
        ks = [e for e in r['events'] if e['kind'] == 'kibi']
        hs = [e for e in r['events'] if e['kind'] == 'hook']
        print(r['round'], r['arm'], r['run'][-2:], r['outcome'], 'caps', r['caps'], 'kibi', len(ks), 'hooks', len(hs),
              'cap_in_kibi', [e['cap_rank'] for e in ks if e['cap_rank']], 'cap_in_hook', [e['cap_rank'] for e in hs if e['cap_rank']],
              'resend_first', next((i for i, e in enumerate(r['events']) if e['resend_rank']), None), 'q', len(r['questions']))


main()
