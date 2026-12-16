import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decisionBlocks } from './blocks.ts';
import { sh } from './shell.ts';
import type { ArcRunRecord } from './types.ts';

/** Per-step copy of the arm's decision store, as text: `steps/<id>/store-export.json`. Read by `fencebench store-grep`. */
export interface StoreExport { step: string; files: Record<string, string> }

const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
const MAX_FILE = 2_000_000;
const text = (f: string): string | undefined => {
  const b = readFileSync(f);
  return b.length > MAX_FILE || b.includes(0) ? undefined : b.toString('utf8');
};

/** Collect every decision store the arm can write, as the text files a person would grep. Binary files (mem0's history database) are left out. */
export function collectStore(dir: string, ws: string, env?: NodeJS.ProcessEnv, live?: string): Record<string, string> {
  const files: Record<string, string> = {};
  const add = (key: string, abs: string) => { if (existsSync(abs) && statSync(abs).isFile()) { const t = text(abs); if (t !== undefined) files[key] = t; } };
  for (const f of ['tracker.json', 'memory.json']) add(`run/${f}`, join(dir, f));
  // The real-tool arms' seed export (`<run>/store-export.json`, read by the audit; a different file from the per-step one) and the other run-level exports.
  for (const f of ['store-export.json', 'mem0-export.json', 'beads-export.jsonl']) add(`run/seed-${f}`, join(dir, f));
  // A store behind its own server (host.json store_snapshot): its content as the arm's snapshot command printed it after the step.
  if (live) files['run/store-snapshot.txt'] = live;
  const giteaDb = join(dir, 'gitea', 'data', 'gitea.db');
  if (existsSync(giteaDb)) {
    const db = new DatabaseSync(giteaDb, { readOnly: true });
    try {
      files['run/gitea-issues.json'] = JSON.stringify(db.prepare('SELECT id, name, content, is_closed FROM issue ORDER BY id').all());
      files['run/gitea-comments.json'] = JSON.stringify(db.prepare('SELECT id, content FROM comment ORDER BY id').all());
    } finally { db.close(); }
  }
  for (const sub of ['bm-notes', 'claude-memory', 'aim-data/wiki']) {
    const root = join(dir, sub);
    if (!existsSync(root)) continue;
    for (const rel of (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.md')).sort()) add(`run/${sub}/${rel}`, join(root, rel));
  }
  const bd = join(dir, 'bd', 'node_modules', '.bin', 'bd');
  if (existsSync(ws) && existsSync(join(ws, '.beads')) && existsSync(bd)) files['workspace/.beads-export'] = sh(`cd ${q(ws)} && ${q(bd)} export --no-color 2>/dev/null`, { quiet: true, env }).stdout;
  if (!existsSync(ws)) return files;
  // In-repository stores: decision records, AGENTS.md, the Kibi KB (its own copy of .kb, ignored or not by git).
  const listed = sh(`git -C ${q(ws)} ls-files -co --exclude-standard -z -- docs/decisions AGENTS.md .kb .beads`, { quiet: true, env }).stdout;
  for (const rel of listed.split('\0').filter(Boolean).sort()) add(`workspace/${rel}`, join(ws, rel));
  const kb = join(ws, '.kb');
  if (existsSync(kb)) for (const rel of (readdirSync(kb, { recursive: true }) as string[]).sort()) add(`workspace/.kb/${rel}`, join(kb, rel));
  const commented = sh(`git -C ${q(ws)} grep --untracked -l -F ${q('// Decision ')}`, { quiet: true, env }).stdout.split('\n').filter(Boolean).sort();
  for (const rel of commented) { const t = text(join(ws, rel)); if (t !== undefined) files[`workspace/${rel}#decision-blocks`] = decisionBlocks(t).join('\n'); }
  return files;
}

/** Writes the step's store export and returns its text, lower-cased, for stop rules. */
export function writeStoreExport(sdir: string, step: string, dir: string, ws: string, env?: NodeJS.ProcessEnv, live?: string): string {
  const out: StoreExport = { step, files: collectStore(dir, ws, env, live) };
  writeFileSync(join(sdir, 'store-export.json'), JSON.stringify(out, null, 2));
  return Object.values(out.files).join('\n').toLowerCase();
}

/** Run directories (those holding a run.json) under `root`, found without descending into a run. */
export function findRunDirs(root: string): string[] {
  if (!existsSync(root)) return [];
  if (existsSync(join(root, 'run.json'))) return [root];
  return readdirSync(root).sort().map((n) => join(root, n)).filter((p) => statSync(p).isDirectory()).flatMap(findRunDirs);
}

export interface GrepRow { run: string; arm: string; step?: string; found?: boolean[]; note?: string }

/** One run's store export after `step` (default: the last step that has one), searched case-insensitively. */
export function grepRun(rd: string, rec: ArcRunRecord, texts: string[], step?: string): GrepRow {
  const ids = step ? [step] : rec.steps.map((s) => s.id).reverse();
  const id = ids.find((s) => existsSync(join(rd, 'steps', s, 'store-export.json')));
  const row: GrepRow = { run: rec.id, arm: rec.spec.arm };
  if (!id) return { ...row, note: step ? `no store export for step ${step}` : 'no store export' };
  const ex = JSON.parse(readFileSync(join(rd, 'steps', id, 'store-export.json'), 'utf8')) as StoreExport;
  const hay = Object.values(ex.files).join('\n').toLowerCase();
  return { ...row, step: id, found: texts.map((t) => hay.includes(t.toLowerCase())) };
}

/** Case-insensitive search of each run's store export, after `step` or the last step that has one. */
export function storeGrep(root: string, arc: string, texts: string[], step?: string): GrepRow[] {
  const rows: GrepRow[] = [];
  for (const rd of findRunDirs(root)) {
    const rec = JSON.parse(readFileSync(join(rd, 'run.json'), 'utf8')) as ArcRunRecord;
    if (rec.spec?.arc === arc) rows.push(grepRun(rd, rec, texts, step));
  }
  return rows;
}

export function renderGrepRow(r: GrepRow, texts: string[]): string {
  if (!r.found) return `${r.arm}/${r.run}\t${r.note}`;
  return `${r.arm}/${r.run}\t${r.step}\t${texts.map((t, i) => `"${t}"=${r.found![i] ? 'yes' : 'no'}`).join('\t')}`;
}
