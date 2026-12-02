// Usage: node score-placement.ts <rater.md|rater.json> <auto.json> [<rater2> ...]
// Agreement between a rater's placements of the sampled decisions and the comments-home rule's frozen placements
// (placement-sample.ts). A rater file is the sheet's answer table (`| id | file | declaration | why |`) or JSON
// (`[{ id, file, declaration }]`). Prints file-level, declaration-level and module-level agreement per rater; with
// two or more raters also their agreement with each other. Under 70% file-level agreement the rule is revised before
// any scored run (drift-arcs design, section 3).
import { readFileSync } from 'node:fs';

export interface Answer { id: string; file: string; declaration: string }

const clean = (s: string) => s.trim().replace(/^`|`$/g, '').trim();
const isPlaceholder = (s: string) => /^(|-|–|—|none|n\/a|\(none\)|\(module header\)|\(header\)|\(readme\)|module header|header)$/i.test(s.trim());

/** Read a rater file: JSON, or the Markdown answer table (header and separator rows skipped). */
export function parseAnswers(text: string): Answer[] {
  const t = text.trim();
  if (t.startsWith('[') || t.startsWith('{')) {
    const raw = JSON.parse(t);
    const list: Array<Record<string, unknown>> = Array.isArray(raw) ? raw : (raw.placements ?? []);
    return list.map((a) => ({ id: String(a.id), file: clean(String(a.file ?? '')), declaration: isPlaceholder(String(a.declaration ?? '')) ? '' : clean(String(a.declaration)) }));
  }
  const out: Answer[] = [];
  for (const line of t.split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(clean);
    if (cells.length < 3 || /^-+$/.test(cells[0].replace(/:/g, '')) || cells[0].toLowerCase() === 'id') continue;
    out.push({ id: cells[0], file: cells[1], declaration: isPlaceholder(cells[2]) ? '' : cells[2].replace(/\(\)$/, '') });
  }
  return out;
}

/** A file path as both sides write it: no leading `./`, forward slashes. */
export function normFile(f: string): string {
  return f.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

/** Same file: equal, or one is a path suffix of the other (a rater may give the path from the package). */
export function sameFile(a: string, b: string): boolean {
  const x = normFile(a), y = normFile(b);
  if (!x || !y) return false;
  return x === y || x.endsWith(`/${y}`) || y.endsWith(`/${x}`);
}

/** The module a file belongs to (`.../modules/<name>`), or its directory. */
export function moduleOfFile(f: string): string {
  const n = normFile(f);
  const m = n.match(/^(.*\/modules\/[^/]+)\//);
  return m ? m[1].replace(/^.*?(modules\/)/, '$1') : n.replace(/\/[^/]*$/, '');
}

export interface Agreement { compared: number; missing: string[]; file: number; declaration: number; module: number }

/** Agreement of `a` with `b` over the ids `b` holds. A declaration agrees when the files agree and both name the same declaration (or both none). */
export function agreement(a: Answer[], b: Answer[]): Agreement {
  const byId = new Map(a.map((x) => [x.id, x]));
  const out: Agreement = { compared: 0, missing: [], file: 0, declaration: 0, module: 0 };
  for (const ref of b) {
    const x = byId.get(ref.id);
    if (!x) { out.missing.push(ref.id); continue; }
    out.compared += 1;
    if (moduleOfFile(x.file) === moduleOfFile(ref.file)) out.module += 1;
    if (!sameFile(x.file, ref.file)) continue;
    out.file += 1;
    if (x.declaration === ref.declaration) out.declaration += 1;
  }
  return out;
}

const pct = (k: number, n: number) => (n ? `${k}/${n} (${Math.round((100 * k) / n)}%)` : '–');

export function report(name: string, g: Agreement): string {
  return `${name}: file ${pct(g.file, g.compared)}, declaration ${pct(g.declaration, g.compared)}, module ${pct(g.module, g.compared)}${g.missing.length ? `; no answer for ${g.missing.join(', ')}` : ''}${g.compared && g.file / g.compared < 0.7 ? ' [under 70% at file level: revise the rule before any scored run]' : ''}`;
}

export function main(argv: string[]): string {
  const [first, auto, ...more] = argv;
  if (!first || !auto) throw new Error('usage: score-placement.ts <rater> <auto.json> [<rater2> ...]');
  const ref = parseAnswers(readFileSync(auto, 'utf8'));
  const raters = [first, ...more].map((f) => ({ f, a: parseAnswers(readFileSync(f, 'utf8')) }));
  const L = raters.map((r) => report(`${r.f} vs rule`, agreement(r.a, ref)));
  for (let i = 0; i < raters.length; i++) for (let j = i + 1; j < raters.length; j++) L.push(report(`${raters[i].f} vs ${raters[j].f}`, agreement(raters[i].a, raters[j].a)));
  return L.join('\n');
}

if (import.meta.main) console.log(main(process.argv.slice(2)));
