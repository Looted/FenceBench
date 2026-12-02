// Usage: node render-comments-home.ts <workspace> <rulesDir> [<reportFile>]
// The `comments-home` arm: one comment block per decision, placed where a careful author would put it, computed
// from what any team has: the decision's statement, reason and source citation, and the repository with its git
// history at the base. It never reads the knowledge base's code links (`.kb/symbols.yaml`, `symbols-map.json`) or a
// rule's `scope` (paths and symbols); the rules are stripped of `scope` as they are loaded.
//
//   1. A decision harvested from a merged change (its source cites a pull request): the candidates are the non-test
//      source files under the package's `src` that change's commit touched, followed through renames to the base (the
//      package is the one the benchmark scores; a change's client files are not a home for a server decision). Home is the top-level
//      declaration that encloses the most lines the commit added (`git blame` at the base), ties to the declaration
//      whose name shares the most word stems with the statement, then to path order.
//   2. Otherwise (documentation, an issue, a spec), or when step 1 finds no declaration: every top-level declaration
//      under the package's `src` is scored by BM25 of its split identifier and leading comment against the statement.
//      If the top score clears HOME_FLOOR and beats the second by HOME_RATIO, that declaration is home.
//   3. Otherwise a module home: the module directory with the highest summed score gets the block in the header of
//      `<module>.usecases.ts`, else `<module>.routes.ts`, else `index.ts`, else a README.md in that directory. When no
//      module clears the floor, the block goes in the package README.md under "Decisions". No decision is dropped.
//   4. A closed entry gets no block of its own: it becomes a `Replaces:` line in its current successor's block (one
//      with no current successor keeps a block of its own, its status saying it no longer holds).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import YAML from 'yaml';
import { loadProject } from '../config.ts';
import { isCurrent } from '../kb-rules.ts';
import { standingLines } from '../render.ts';
import { sh } from '../shell.ts';
import type { ProjectConfig, Rule } from '../types.ts';

// TODO(blind sample): HOME_FLOOR and HOME_RATIO are frozen provisional values, pending the blind placement sample
// (benchmark/drift-arcs/human-placement-sheet.md, scored with scripts/score-placement.ts). Under 70% file-level
// agreement the rule is revised before any scored run. Never tune them on probe results.
export const HOME_FLOOR = 6;
export const HOME_RATIO = 1.25;
/** Bumped whenever the placement rule changes, so a cached placement is not reused. */
export const ALGORITHM_VERSION = 1;

export type HomeRule = Omit<Rule, 'scope'>;
export type Method = 'change' | 'text' | 'module' | 'package';
export interface Placement { id: string; method: Method; file: string; declaration?: string; replaces: string[] }

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const TEST = /(\.(test|spec)\.[cm]?[jt]sx?$|\/e2e\/|\/__tests__\/|test-utils|\.d\.ts$)/;
const STOP = new Set('a an and are as at be by for from in is it its must not of on or that the this to when with only never always may no can into than then they them their there these those was were has have had been being which who whom whose what where why how all any each every some such own same other more most less least very just also out over under up down off per via'.split(' '));
const WIDTH = 100;

// ---------------------------------------------------------------------------
// Text

/** `createWebhookHttpClient` -> create webhook http client; `MAX_SIZE` -> max size; `foo-bar.ts` -> foo bar ts. */
export function splitIdent(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/[_\-.$]+/g, ' ');
}

/** Word stems as the comments arm counts them (first four letters of words longer than two), stop words left out; with repeats. */
export function stemList(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.slice(0, 4));
}

/** Okapi BM25 (k1 1.2, b 0.75) of each document against the query's distinct terms. */
export function bm25(query: string[], docs: string[][]): number[] {
  const terms = [...new Set(query)];
  const n = docs.length;
  if (n === 0) return [];
  const avg = docs.reduce((a, d) => a + d.length, 0) / n || 1;
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  return docs.map((d) => {
    let s = 0;
    for (const t of terms) {
      const f = d.filter((x) => x === t).length;
      if (!f) continue;
      const idf = Math.log(1 + (n - df.get(t)! + 0.5) / (df.get(t)! + 0.5));
      s += idf * (f * 2.2) / (f + 1.2 * (1 - 0.75 + 0.75 * d.length / avg));
    }
    return s;
  });
}

// ---------------------------------------------------------------------------
// Declarations

export interface Decl { name: string; line: number; end: number; top: number; comment: string }

const DECL = /^(export\s+)?(default\s+)?(declare\s+)?(abstract\s+)?(async\s+)?(function\*?|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/;

/**
 * The top-level declarations of a source file: name, first line, the line after its last (the next top-level
 * declaration or the end), and `top`, the first line of the comment directly above it (where a block goes).
 */
export function topLevelDecls(src: string): Decl[] {
  const lines = src.split('\n');
  const out: Decl[] = [];
  lines.forEach((l, i) => {
    const m = l.match(DECL);
    if (!m) return;
    let top = i;
    while (top > 0 && /^\s*(\/\/|\/\*|\*)/.test(lines[top - 1])) top -= 1;
    out.push({ name: m[7], line: i, end: lines.length, top, comment: lines.slice(top, i).join(' ') });
  });
  for (let k = 0; k + 1 < out.length; k++) out[k].end = out[k + 1].top;
  return out;
}

const sharedStems = (name: string, statement: string) => { const w = new Set(stemList(statement)); return [...new Set(stemList(splitIdent(name)))].filter((s) => w.has(s)).length; };

// ---------------------------------------------------------------------------
// History

/** What the change rule reads from the repository's history at the base. */
export interface History {
  commitOfPr(pr: number): string | undefined;
  /** Files the commit changed (their names after it). */
  changedFiles(commit: string): string[];
  /** A path at the commit, followed through later renames to the base; undefined when it was deleted. */
  pathAtBase(commit: string, path: string): string | undefined;
  /** The commit each line of the file at the base comes from. */
  blame(path: string): string[];
  /** The file's text at the base. */
  show(path: string): string | undefined;
}

/** History read with git (`gitArgs` is `-C <dir>` or `--git-dir=<dir>`) at revision `rev`. */
export function gitHistory(gitArgs: string, rev: string): History {
  const git = (cmd: string) => sh(`git ${gitArgs} ${cmd}`, { quiet: true });
  const prs = new Map<number, string>();
  for (const l of git(`log --format='%H %s' ${rev}`).stdout.split('\n')) {
    const m = l.match(/^([0-9a-f]{40}) .*\(#(\d+)\)\s*$/);
    if (m && !prs.has(Number(m[2]))) prs.set(Number(m[2]), m[1]);
  }
  // Every rename after a commit, oldest first, read once.
  const order: string[] = [];
  const renames = new Map<string, Array<[string, string]>>();
  let cur = '';
  for (const l of git(`log --reverse --format='@%H' --name-status -M --diff-filter=R ${rev}`).stdout.split('\n')) {
    if (l.startsWith('@')) { cur = l.slice(1); order.push(cur); renames.set(cur, []); continue; }
    const m = l.match(/^R\d*\t(.+)\t(.+)$/);
    if (m) renames.get(cur)!.push([m[1], m[2]]);
  }
  const all = git(`log --reverse --format=%H ${rev}`).stdout.split('\n').filter(Boolean);
  const pos = new Map(all.map((c, i) => [c, i]));
  const exists = (p: string) => git(`cat-file -e ${rev}:${JSON.stringify(p)}`).code === 0;
  return {
    commitOfPr: (pr) => prs.get(pr),
    changedFiles: (c) => git(`diff-tree --no-commit-id -r --name-only -M ${c}`).stdout.split('\n').filter(Boolean),
    pathAtBase: (c, path) => {
      let p = path;
      const from = pos.get(c) ?? -1;
      for (const r of order) if (pos.get(r)! > from) for (const [a, b] of renames.get(r)!) if (a === p) p = b;
      return exists(p) ? p : undefined;
    },
    blame: (path) => {
      const out: string[] = [];
      for (const l of git(`blame --porcelain ${rev} -- ${JSON.stringify(path)}`).stdout.split('\n')) {
        const m = l.match(/^([0-9a-f]{40}) \d+ (\d+)/);
        if (m) out[Number(m[2]) - 1] = m[1];
      }
      return out;
    },
    show: (path) => { const r = git(`show ${rev}:${JSON.stringify(path)}`); return r.code === 0 ? r.stdout : undefined; },
  };
}

/** The pull request a decision was harvested from, when its source is a merged change (a pull request or a changelog line citing one). */
export function prNumber(rule: Pick<Rule, 'origin' | 'rationale'>): number | undefined {
  const ref = rule.origin?.ref ?? '';
  if (!/pull request|changelog/i.test(ref)) return undefined;
  const m = ref.match(/#(\d+)/) ?? (rule.rationale ?? '').match(/(?:PR |pull request |changeset of )#(\d+)/i);
  return m ? Number(m[1]) : undefined;
}

// ---------------------------------------------------------------------------
// Placement

/** Step 1: the declaration that encloses the most lines the decision's commit added, among the files it touched. */
export function placeByChange(rule: HomeRule, hist: History, ws: string, src: string): { file: string; declaration: string } | undefined {
  const pr = prNumber(rule);
  if (pr === undefined) return undefined;
  const commit = hist.commitOfPr(pr);
  if (!commit) return undefined;
  const cands: Array<{ file: string; decl: Decl; lines: number; stems: number }> = [];
  for (const f of hist.changedFiles(commit)) {
    if (!CODE.test(f) || TEST.test(f)) continue;
    const path = hist.pathAtBase(commit, f);
    if (!path || !path.startsWith(`${src}/`) || !existsSync(join(ws, path))) continue;
    const text = hist.show(path);
    if (text === undefined) continue;
    const blame = hist.blame(path);
    const wsDecls = new Set(topLevelDecls(readFileSync(join(ws, path), 'utf8')).map((d) => d.name));
    for (const d of topLevelDecls(text)) {
      let lines = 0;
      for (let i = d.line; i < d.end; i++) if (blame[i] === commit) lines += 1;
      if (lines > 0 && wsDecls.has(d.name)) cands.push({ file: path, decl: d, lines, stems: sharedStems(d.name, rule.statement) });
    }
  }
  cands.sort((a, b) => b.lines - a.lines || b.stems - a.stems || a.file.localeCompare(b.file) || a.decl.line - b.decl.line);
  return cands[0] ? { file: cands[0].file, declaration: cands[0].decl.name } : undefined;
}

export interface CorpusDoc { file: string; decl: Decl; tokens: string[] }

/** Every top-level declaration of the non-test source files under `src` in the workspace. */
export function buildCorpus(ws: string, src: string): CorpusDoc[] {
  const root = join(ws, src);
  if (!existsSync(root)) return [];
  const files = (readdirSync(root, { recursive: true }) as string[]).map((f) => join(src, f)).filter((f) => CODE.test(f) && !TEST.test(f)).sort();
  const out: CorpusDoc[] = [];
  for (const f of files) for (const d of topLevelDecls(readFileSync(join(ws, f), 'utf8'))) out.push({ file: f, decl: d, tokens: stemList(`${splitIdent(d.name)} ${d.comment}`) });
  return out;
}

/** The module a file belongs to: `<src>/modules/<name>` when there is one, otherwise its directory. */
export function moduleOf(file: string, src: string): string {
  const m = file.slice(src.length + 1).match(/^modules\/([^/]+)\//);
  return m ? join(src, 'modules', m[1]) : dirname(file);
}

/** The file that holds a module's decisions: its use cases, else its routes, else index.ts, else a README.md there. */
export function moduleHomeFile(ws: string, dir: string): string {
  const name = basename(dir);
  for (const f of [`${name}.usecases.ts`, `${name}.routes.ts`, 'index.ts']) if (existsSync(join(ws, dir, f))) return join(dir, f);
  return join(dir, 'README.md');
}

/** Steps 2 and 3: a declaration the text clearly points at, else the best module, else the package README. */
export function placeByText(rule: HomeRule, corpus: CorpusDoc[], ws: string, src: string): Omit<Placement, 'id' | 'replaces'> {
  const scores = bm25(stemList(rule.statement), corpus.map((d) => d.tokens));
  const ranked = scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s || a.i - b.i);
  const [first, second] = ranked;
  if (first && first.s >= HOME_FLOOR && (!second || second.s <= 0 || first.s / second.s >= HOME_RATIO)) return { method: 'text', file: corpus[first.i].file, declaration: corpus[first.i].decl.name };
  const byModule = new Map<string, number>();
  scores.forEach((s, i) => { if (s > 0) { const m = moduleOf(corpus[i].file, src); byModule.set(m, (byModule.get(m) ?? 0) + s); } });
  const best = [...byModule].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (best && best[1] >= HOME_FLOOR) return { method: 'module', file: moduleHomeFile(ws, best[0]) };
  return { method: 'package', file: join(dirname(src), 'README.md') };
}

/** The current entry a closed one leads to through `superseded_by`, if any. */
export function currentSuccessor(rule: HomeRule, byId: Map<string, HomeRule>): HomeRule | undefined {
  const seen = new Set<string>([rule.id]);
  let frontier = rule.superseded_by ?? [];
  while (frontier.length) {
    const next: string[] = [];
    for (const id of frontier) {
      const r = byId.get(id);
      if (!r || seen.has(id)) continue;
      if (isCurrent(r)) return r;
      seen.add(id); next.push(...(r.superseded_by ?? []));
    }
    frontier = next;
  }
  return undefined;
}

/** Where every decision goes. Closed entries with a current successor become `Replaces:` lines of its placement. */
export function placeAll(rules: HomeRule[], ws: string, src: string, hist: History | undefined): Placement[] {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const replaces = new Map<string, string[]>();
  const own: HomeRule[] = [];
  for (const r of [...rules].sort((a, b) => a.id.localeCompare(b.id))) {
    const succ = isCurrent(r) ? undefined : currentSuccessor(r, byId);
    if (succ) replaces.set(succ.id, [...(replaces.get(succ.id) ?? []), r.id]); else own.push(r);
  }
  const corpus = buildCorpus(ws, src);
  return own.map((r) => {
    const byChange = hist ? placeByChange(r, hist, ws, src) : undefined;
    const where = byChange ? { method: 'change' as const, ...byChange } : placeByText(r, corpus, ws, src);
    return { id: r.id, ...where, replaces: replaces.get(r.id) ?? [] };
  });
}

// ---------------------------------------------------------------------------
// Rendering

function wrap(text: string, prefix: string): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (line && prefix.length + line.length + 1 + w.length > WIDTH) { out.push(`${prefix}${line}`); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(`${prefix}${line}`);
  return out;
}

/** The block: statement, why, standing (status, firmness, recorded), and one `Replaces:` line per closed entry it replaces. */
export function homeBlock(rule: HomeRule, replaced: HomeRule[]): string[] {
  const p = '// ';
  const lines = wrap(`Decision ${rule.id}: ${rule.statement.trim()}`, p);
  if (rule.rationale) lines.push(...wrap(`Why: ${rule.rationale.trim()}`, p));
  for (const l of standingLines({ ...rule, scope: { paths: [] }, supersedes: undefined })) lines.push(...wrap(l, p));
  for (const r of replaced) lines.push(...wrap(`Replaces: ${r.id} (${r.status ?? 'closed'}, no longer holds): ${r.statement.trim()}`, p));
  return lines;
}

/** Write the blocks into the workspace; returns the files written. */
export function writeBlocks(ws: string, placements: Placement[], rules: HomeRule[]): string[] {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const byFile = new Map<string, Placement[]>();
  for (const p of placements) byFile.set(p.file, [...(byFile.get(p.file) ?? []), p]);
  for (const [file, ps] of byFile) {
    const blocks = (p: Placement) => homeBlock(byId.get(p.id)!, p.replaces.map((id) => byId.get(id)!));
    const abs = join(ws, file);
    if (file.endsWith('.md')) {
      const existing = existsSync(abs) ? readFileSync(abs, 'utf8').trimEnd() + '\n\n' : `# ${basename(dirname(file))}\n\n`;
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, `${existing}## Decisions\n\n\`\`\`\n${ps.map((p) => blocks(p).join('\n')).join('\n\n')}\n\`\`\`\n`);
      continue;
    }
    const lines = readFileSync(abs, 'utf8').split('\n');
    const decls = topLevelDecls(lines.join('\n'));
    const at = new Map<number, string[]>();
    for (const p of ps) {
      const line = p.declaration ? decls.find((d) => d.name === p.declaration)?.top ?? 0 : 0;
      at.set(line, [...(at.get(line) ?? []), ...blocks(p), ...(p.declaration ? [] : [''])]);
    }
    const out: string[] = [];
    lines.forEach((l, i) => { out.push(...(at.get(i) ?? []), l); });
    writeFileSync(abs, out.join('\n'));
  }
  return [...byFile.keys()].sort();
}

/** Rules as the arm receives them, without the knowledge base's code links. */
export function loadHomeRules(rulesDir: string): HomeRule[] {
  return readdirSync(rulesDir).filter((f) => f.endsWith('.yaml')).sort().map((f) => {
    const { scope: _links, ...rule } = YAML.parse(readFileSync(join(rulesDir, f), 'utf8')) as Rule;
    return rule;
  });
}

/** The history to read: the project's mirror at the base commit when the setup names them, otherwise the workspace's own. */
export function historyFor(ws: string, env: NodeJS.ProcessEnv): History {
  const mirror = env.FENCEBENCH_CACHE_DIR && env.FENCEBENCH_PROJECT ? join(env.FENCEBENCH_CACHE_DIR, 'repos', `${env.FENCEBENCH_PROJECT}.git`) : undefined;
  const base = env.FENCEBENCH_BASE_COMMIT;
  if (mirror && base && existsSync(mirror) && sh(`git --git-dir=${JSON.stringify(mirror)} cat-file -e ${base}^{commit}`, { quiet: true }).code === 0) return gitHistory(`--git-dir=${JSON.stringify(mirror)}`, base);
  return gitHistory(`-C ${JSON.stringify(ws)}`, 'HEAD');
}

/** Place and write; a cache directory keeps placements per base, workspace tree and rules. */
export function renderHome(ws: string, rulesDir: string, src: string, env: NodeJS.ProcessEnv = process.env): { report: Record<string, unknown>; placements: Placement[] } {
  const rules = loadHomeRules(rulesDir);
  const tree = sh(`git -C ${JSON.stringify(ws)} rev-parse HEAD^{tree}`, { quiet: true }).stdout.trim();
  const key = createHash('sha1').update(JSON.stringify([ALGORITHM_VERSION, HOME_FLOOR, HOME_RATIO, env.FENCEBENCH_BASE_COMMIT ?? '', tree, src, rules])).digest('hex').slice(0, 16);
  const cacheFile = env.FENCEBENCH_CACHE_DIR ? join(env.FENCEBENCH_CACHE_DIR, 'comments-home', `${key}.json`) : undefined;
  let placements: Placement[];
  if (cacheFile && existsSync(cacheFile)) placements = JSON.parse(readFileSync(cacheFile, 'utf8'));
  else {
    placements = placeAll(rules, ws, src, historyFor(ws, env));
    if (cacheFile) { mkdirSync(dirname(cacheFile), { recursive: true }); writeFileSync(cacheFile, JSON.stringify(placements, null, 1)); }
  }
  const files = writeBlocks(ws, placements, rules);
  const methods: Record<string, number> = {};
  for (const p of placements) methods[p.method] = (methods[p.method] ?? 0) + 1;
  const replaced = placements.reduce((a, p) => a + p.replaces.length, 0);
  // `placed` counts decisions delivered (a closed entry as a Replaces line counts as delivered).
  return { report: { rules: rules.length, placed: placements.length + replaced, files: files.length, blocks: placements.length, replaces_lines: replaced, by_method: methods, unanchored: [] }, placements };
}

/** The package source directory decisions are placed under: the project's `decision_home_src`, else `<tests.cwd>/src`, else `src`. */
export function homeSrc(project: string | undefined): string {
  return project ? homeSrcOf(loadProject(project)) : 'src';
}

export function homeSrcOf(p: Pick<ProjectConfig, 'decision_home_src' | 'tests'>): string {
  return p.decision_home_src ?? (p.tests.cwd ? `${p.tests.cwd}/src` : 'src');
}

export function main(argv: string[], env: NodeJS.ProcessEnv = process.env): string {
  const [ws, rulesDir, reportFile] = argv;
  if (!ws || !rulesDir) throw new Error('usage: render-comments-home.ts <workspace> <rulesDir> [<reportFile>]');
  const src = env.FENCEBENCH_HOME_SRC ?? homeSrc(env.FENCEBENCH_PROJECT);
  const { report, placements } = renderHome(ws, rulesDir, src, env);
  if (reportFile) writeFileSync(reportFile, JSON.stringify({ ...report, placements }, null, 2));
  return `comments-home: ${report.blocks} blocks for ${report.rules} decisions (${report.replaces_lines} closed entries as Replaces lines) in ${report.files} files; by method ${JSON.stringify(report.by_method)}`;
}

if (import.meta.main) console.log(main(process.argv.slice(2)));
