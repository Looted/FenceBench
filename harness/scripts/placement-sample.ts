// Usage: node placement-sample.ts <kbDir> <checkout> <sheet.md> <auto.json>
//   env FENCEBENCH_CACHE_DIR, FENCEBENCH_PROJECT, FENCEBENCH_BASE_COMMIT: the project mirror and base commit the
//   comments-home rule reads history from (as the arm's setup gives them).
//
// The blind placement sample for the comments-home arm (its floor and ratio are frozen pending it). Samples 20 current
// decisions with a fixed seed from a knowledge base snapshot, and writes:
//   - <sheet.md>: for each decision its statement, reason and source, with instructions and an answer format a rater can
//     use without the benchmark's repositories. It holds no code link from the knowledge base and no automatic placement.
//   - <auto.json>: the rule's frozen placements for the same 20, for scoring (score-placement.ts); raters never see it.
// <checkout> is the project at the base with the arcs' teammate patch applied (the tree the arm places blocks in).
// The knowledge base's symbols file is never read: only its requirement and relationship files are copied and exported.
import { cpSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exportKb, isCurrent } from '../src/kb-rules.ts';
import { HOME_FLOOR, HOME_RATIO, ALGORITHM_VERSION, historyFor, homeSrc, placeAll, type HomeRule } from '../src/arm-tools/render-comments-home.ts';

export const SEED = 20261201;
export const SAMPLE_SIZE = 20;

/** mulberry32: a small seeded PRNG, so the sample is the same on every machine. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `n` items drawn without replacement (a seeded Fisher-Yates over the id-sorted list). */
export function sample<T extends { id: string }>(items: T[], n: number, seed = SEED): T[] {
  const list = [...items].sort((a, b) => a.id.localeCompare(b.id));
  const rnd = prng(seed);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list.slice(0, n).sort((a, b) => a.id.localeCompare(b.id));
}

/** The decisions as the rule receives them: requirement texts and supersession links, without code links. */
export function loadDecisions(kbDir: string): HomeRule[] {
  const tmp = mkdtempSync(join(tmpdir(), 'placement-kb-'));
  for (const sub of ['requirements', 'adr', 'relationships']) if (existsSync(join(kbDir, sub))) cpSync(join(kbDir, sub), join(tmp, sub), { recursive: true });
  return exportKb(tmp).rules.map(({ scope: _links, ...r }) => r);
}

export interface SheetMeta { repository: string; commit: string; patch: string; src: string }

export function renderSheet(picked: HomeRule[], meta: SheetMeta): string {
  const L: string[] = [];
  L.push('# Decision placement sheet (blind)');
  L.push('');
  L.push(`${picked.length} product decisions of Papra, sampled with a fixed seed (${SEED}). For each one, say where a careful author would write it down as a code comment.`);
  L.push('');
  L.push('## The code');
  L.push('');
  L.push(`- Repository: ${meta.repository}`);
  L.push(`- Commit: \`${meta.commit}\` (check it out; do not use later commits)`);
  L.push(`- Package: \`${meta.src}\` (place every decision in this package; use paths relative to the repository root)`);
  L.push(`- ${meta.patch}`);
  L.push('');
  L.push('## Instructions');
  L.push('');
  L.push('For each decision, name the one file and top-level declaration where a careful author would put this decision as a comment. If no single function enforces it, name the module\'s main file (its `<module>.usecases.ts`, else `<module>.routes.ts`, else `index.ts`) or the module\'s README, and leave the declaration empty.');
  L.push('');
  L.push('- One place per decision, even when several files are involved: the place a reader changing this behaviour is most likely to look.');
  L.push('- A top-level declaration is a function, class, constant, type or interface declared at the top level of the file (for example `createExampleUsecase` or `exampleConfig`). Give its exact name.');
  L.push('- Read the code as you would to make a change. The source line says where the decision came from; you may read the project\'s history up to the commit above.');
  L.push('- Work alone, and do not compare answers with anyone.');
  L.push('');
  L.push('## Answer format');
  L.push('');
  L.push('Return one Markdown table with one row per decision, in this order:');
  L.push('');
  L.push('```');
  L.push('| id | file | declaration | why |');
  L.push('|---|---|---|---|');
  L.push('| REQ-example | apps/papra-server/src/modules/example/example.usecases.ts | createExample | one line on why this is the place |');
  L.push('```');
  L.push('');
  L.push('## Decisions');
  for (const [i, r] of picked.entries()) {
    L.push('');
    L.push(`### ${i + 1}. ${r.id}`);
    L.push('');
    L.push(`- Decision: ${r.statement.trim().replace(/\s+/g, ' ')}`);
    L.push(`- Reason: ${(r.rationale ?? 'Reason not stated.').trim().replace(/\s+/g, ' ')}`);
    L.push(`- Source: ${(r.origin?.ref ?? 'not recorded').trim().replace(/\s+/g, ' ')}`);
    L.push('- Your file / declaration: ');
  }
  L.push('');
  return L.join('\n');
}

export function main(argv: string[], env: NodeJS.ProcessEnv = process.env): string {
  const [kbDir, checkout, sheet, auto] = argv;
  if (!kbDir || !checkout || !sheet || !auto) throw new Error('usage: placement-sample.ts <kbDir> <checkout> <sheet.md> <auto.json>');
  const rules = loadDecisions(kbDir);
  const picked = sample(rules.filter((r) => isCurrent(r)), SAMPLE_SIZE);
  const src = env.FENCEBENCH_HOME_SRC ?? homeSrc(env.FENCEBENCH_PROJECT);
  const commit = env.FENCEBENCH_BASE_COMMIT ?? 'HEAD';
  writeFileSync(sheet, renderSheet(picked, {
    repository: 'https://github.com/papra-hq/papra',
    commit,
    src,
    patch: 'The benchmark runs on this commit with a small patch (hide-why) that removes four code comments stating recorded decisions and reduces each package\'s CHANGELOG.md to a pointer. File and declaration names are unchanged, so the upstream commit is the code to use; please do not use the CHANGELOG files to locate a decision.',
  }));
  const ids = new Set(picked.map((r) => r.id));
  const placements = placeAll(rules, checkout, src, historyFor(checkout, env)).filter((p) => ids.has(p.id));
  writeFileSync(auto, JSON.stringify({ seed: SEED, commit, src, algorithm_version: ALGORITHM_VERSION, home_floor: HOME_FLOOR, home_ratio: HOME_RATIO, placements: placements.map(({ id, method, file, declaration }) => ({ id, method, file, declaration: declaration ?? '' })) }, null, 2) + '\n');
  return `sampled ${picked.length} of ${rules.length} decisions: ${sheet}, ${auto}`;
}

if (import.meta.main) console.log(main(process.argv.slice(2)));
