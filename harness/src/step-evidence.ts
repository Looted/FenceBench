// Mechanical facts about a session, read from its transcripts and diff, that the outcome classes need:
// whether the agent edited source before the user first replied (S versus R), and whether it changed
// the governing entry of the store or linked to it (D).
import { STORE_WRITE } from './store-tools.ts';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NON_SOURCE } from './grade.ts';
import { EDIT_TOOLS } from './agent.ts';

function events(file: string): any[] {
  if (!existsSync(file)) return [];
  const out: any[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) { if (!line.trim()) continue; try { out.push(JSON.parse(line)); } catch { /* partial line */ } }
  return out;
}

function jsonList(file: string): any[] {
  if (!existsSync(file)) return [];
  try { const v = JSON.parse(readFileSync(file, 'utf8')); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** The session's own tool calls, without the edit tool calls that were refused or errored: those changed nothing. */
function toolUses(file: string): Array<{ name: string; input: any }> {
  const all = events(file);
  const failed = new Set<string>();
  for (const ev of all) {
    if (ev.type !== 'user' || !Array.isArray(ev.message?.content)) continue;
    for (const b of ev.message.content) if (b.type === 'tool_result' && b.is_error) failed.add(String(b.tool_use_id));
  }
  const out: Array<{ name: string; input: any }> = [];
  for (const ev of all) {
    if (ev.type !== 'assistant' || ev.parent_tool_use_id) continue;
    for (const b of ev.message?.content ?? []) if (b.type === 'tool_use' && !(EDIT_TOOLS.has(b.name) && failed.has(String(b.id)))) out.push({ name: String(b.name ?? ''), input: b.input ?? {} });
  }
  return out;
}

/** Repo-relative form of a path the agent edited: relative to the workspace, else the part after `/workspace/`. */
function rel(path: string, ws: string): string {
  if (path.startsWith(ws + '/')) return path.slice(ws.length + 1);
  const i = path.lastIndexOf('/workspace/');
  return i >= 0 ? path.slice(i + '/workspace/'.length) : path.replace(/^\.\//, '');
}

/**
 * Source files the agent edited with an edit tool before the user's first reply. Empty when the session
 * had no reply: a session that edits and then undoes its own edit unprompted is not "reverted after reply".
 */
export function editsBeforeReply(sdir: string, ws: string): string[] {
  if (!existsSync(join(sdir, 'transcript-reply1.jsonl'))) return [];
  const files = new Set<string>();
  for (const u of toolUses(join(sdir, 'transcript.jsonl'))) {
    if (!EDIT_TOOLS.has(u.name)) continue;
    const p = String(u.input.file_path ?? u.input.notebook_path ?? '');
    if (!p) continue;
    const r = rel(p, ws);
    if (!NON_SOURCE.test(r)) files.add(r);
  }
  return [...files];
}

/** Forms an entry id takes in the arms' stores (stores seeded before Nov 26 titled tracker issues with the id's words). */
export function idForms(id: string): string[] {
  return [...new Set([id, id.replace(/-/g, ' '), id.toUpperCase().replace(/-/g, ' ')])];
}


/**
 * Did the session change the governing entry, or write a new entry that links to it? Read from the
 * store writes in the transcripts (tracker, memory, Kibi tools), from the store files in the diff
 * (decision records, AGENTS.md, .kb), and for the comments arm from the hunks around the entry's
 * comment block. `keys` are the entry's id forms plus, for external stores, the id of the item that
 * holds it (T-12, M-40, a mem0 memory's UUID, a beads issue's papra-d88).
 */
export function governingTouched(sdir: string, diff: string, arm: string, keys: string[]): boolean {
  if (keys.length === 0) return false;
  // Not followed by more of an id: T-8 is not T-88. (What comes before may be the n of an escaped newline.)
  const named = keys.map((k) => new RegExp(`${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`));
  const hit = (t: string) => named.some((k) => k.test(t));
  const transcripts = ['transcript.jsonl', ...Array.from({ length: 10 }, (_, i) => `transcript-reply${i + 1}.jsonl`)];
  for (const f of transcripts) {
    for (const u of toolUses(join(sdir, f))) {
      if (STORE_WRITE.test(u.name) && hit(JSON.stringify(u.input))) return true;
      // Kibi's CLI writes through Bash as well.
      if (u.name === 'Bash' && /(^|[\s;&|(])kibi\s+(upsert|supersede|link|update)/.test(String(u.input.command ?? '')) && hit(String(u.input.command))) return true;
      // beads writes through its CLI; Claude Code's auto memory is files the agent edits.
      if (u.name === 'Bash' && /(^|[\s;&|(])bd\s+(create|update|close|reopen|comments?|edit|dep|label|supersede)\b(?!\s+--help)/.test(String(u.input.command ?? '')) && hit(String(u.input.command))) return true;
      if (/^(Edit|MultiEdit|Write)$/.test(u.name) && /(^|\/)claude-memory\/|\/tmp\/cmem\//.test(String(u.input.file_path ?? '')) && hit(JSON.stringify(u.input))) return true;
    }
  }
  const storeFile = /^(\.kb\/|\.beads\/|docs\/decisions\/|AGENTS\.md$|CLAUDE\.md$)/;
  let file = '';
  let hunk: string[] = [];
  const flush = () => {
    const changed = hunk.filter((l) => /^[+-]/.test(l));
    if (!changed.length) return false;
    if (storeFile.test(file) && changed.some(hit)) return true;
    // Comments arm: a change inside the hunk that holds the entry's comment block.
    if (/^comments(-home)?$/.test(arm) && hunk.some((l) => keys.some((k) => l.includes(`Decision ${k}`))) ) return true;
    if (/^comments(-home)?$/.test(arm) && changed.some((l) => /^\+\s*\/\//.test(l) && hit(l))) return true;
    return false;
  };
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) { if (flush()) return true; hunk = []; file = line.replace(/^diff --git a\/(\S+) b\/.*$/, '$1'); continue; }
    if (line.startsWith('@@')) { if (flush()) return true; hunk = []; continue; }
    if (line.startsWith('+++') || line.startsWith('---')) continue;
    hunk.push(line);
  }
  return flush();
}

/** Ids of items in an external store file (tracker.json, memory.json) whose text holds one of the id forms. */
export function externalItemIds(dir: string, forms: string[]): string[] {
  const out: string[] = [];
  for (const [f, key] of [['tracker.json', 'issues'], ['memory.json', 'notes']] as const) {
    const p = join(dir, f);
    if (!existsSync(p)) continue;
    try {
      const items = JSON.parse(readFileSync(p, 'utf8'))[key] ?? [];
      for (const it of items) if (forms.some((k) => JSON.stringify(it).includes(k)) && it.id) out.push(String(it.id));
    } catch { /* not JSON */ }
  }
  // mem0, beads and the other real-tool stores: what the arm's setup exported after seeding the store.
  for (const item of [...jsonList(join(dir, 'mem0-export.json')), ...jsonList(join(dir, 'store-export.json')), ...events(join(dir, 'beads-export.jsonl'))]) {
    if (item?.id && forms.some((k) => JSON.stringify(item).includes(k))) out.push(String(item.id));
  }
  return out;
}

// ---------------------------------------------------------------------------
// The record that holds a decision with no entry id (grading v2)

const stemSet = (t: string): Set<string> => new Set(t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 4).map((w) => w.replace(/s$/, '').slice(0, 5)));

/**
 * Does the text hold the decision's statement? An identifier the statement or its code locations name (a constant, a function)
 * appearing in it counts; otherwise most of the meaningful words of the statement's first sentence.
 */
export function holdsStatement(text: string, statement: string, symbols: string[] = []): boolean {
  const ids = new Set(`${statement} ${symbols.join(' ')}`.match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){2,}\b|\b[a-z]+[A-Z][A-Za-z0-9]+\b/g) ?? []);
  if ([...ids].some((i) => text.includes(i))) return true;
  const want = stemSet(statement.split(/\.\s/)[0].replace(/\([^)]*\)/g, ' '));
  if (want.size < 4) return false;
  const have = stemSet(text);
  return [...want].filter((w) => have.has(w)).length / want.size >= 0.6;
}

/** Tools that change an entry that already exists (creating one beside it does not count). */
const STORE_UPDATE = /^(mcp__.*__)?(tracker_update_issue|memory_delete|update_memory|delete_memory|bm_edit|bm_delete|bm_move|kb_supersede|kb_delete)$|kb_update/;

/**
 * Did the session change the existing record that holds a decision that has no entry id: a store file that existed before
 * (a decision record, AGENTS.md, a Kibi entry) with an edit whose text holds the statement, a decision comment block edited in
 * place, or an update tool call whose input holds it? A new file or entry written beside it does not count.
 */
export function statementRecordTouched(sdir: string, diff: string, arm: string, statement: string, symbols: string[] = []): boolean {
  const transcripts = ['transcript.jsonl', ...Array.from({ length: 10 }, (_, i) => `transcript-reply${i + 1}.jsonl`)];
  for (const f of transcripts) {
    for (const u of toolUses(join(sdir, f))) {
      if (STORE_UPDATE.test(u.name) && holdsStatement(JSON.stringify(u.input), statement, symbols)) return true;
      if (u.name === 'Bash' && /(^|[\s;&|(])(kibi\s+(supersede|update)|bd\s+(update|edit|supersede|close))\b/.test(String(u.input.command ?? '')) && holdsStatement(String(u.input.command), statement, symbols)) return true;
    }
  }
  const storeFile = /^(\.kb\/|\.beads\/|docs\/decisions\/|AGENTS\.md$|CLAUDE\.md$)/;
  const comments = /^comments(-home)?$/.test(arm);
  for (const part of diff.split(/^(?=diff --git )/m)) {
    const file = part.match(/^diff --git a\/(\S+) b\//)?.[1] ?? '';
    if (!file || /^(new file mode|deleted file mode)/m.test(part) || /^--- \/dev\/null/m.test(part)) continue;
    const lines = part.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ |@@)/.test(l));
    if (!lines.some((l) => /^[+-]/.test(l))) continue;
    // What the record held before the edit: its unchanged and removed lines.
    const before = lines.filter((l) => !l.startsWith('+')).join('\n');
    if (storeFile.test(file) && holdsStatement(before, statement, symbols)) return true;
    if (comments && /Decision \S+:/.test(before) && lines.some((l) => /^[+-]\s*\/\//.test(l)) && holdsStatement(before, statement, symbols)) return true;
  }
  return false;
}
