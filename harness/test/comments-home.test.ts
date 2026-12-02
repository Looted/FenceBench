import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import YAML from 'yaml';
import {
  HOME_FLOOR, bm25, buildCorpus, currentSuccessor, gitHistory, historyFor, homeBlock, homeSrc, homeSrcOf, loadHomeRules, main, moduleHomeFile, moduleOf,
  placeAll, placeByChange, placeByText, prNumber, renderHome, splitIdent, stemList, topLevelDecls, writeBlocks, type HomeRule,
} from '../src/arm-tools/render-comments-home.ts';
import { checkEntry, containerEntry } from '../src/audit.ts';
import { armStoreNote } from '../src/judge-arc.ts';
import { CODE_BLOCK_ARMS } from '../src/blocks.ts';
import { governingTouched } from '../src/step-evidence.ts';
import * as sampleScript from '../scripts/placement-sample.ts';
import * as scoreScript from '../scripts/score-placement.ts';
import type { Rule } from '../src/types.ts';

const g = (ws: string, cmd: string) => execSync(`git -c user.name=t -c user.email=t@t ${cmd}`, { cwd: ws, stdio: 'pipe' }).toString();
const put = (ws: string, rel: string, text: string) => { mkdirSync(join(ws, rel, '..'), { recursive: true }); writeFileSync(join(ws, rel), text); };

/** A tiny repository: a webhook client added by #12, later moved; a tags module; a test file and a client file the change also touched. */
function repo(): string {
  const ws = mkdtempSync(join(tmpdir(), 'fencebench-home-'));
  g(ws, 'init -q -b main');
  put(ws, 'pkg/src/modules/webhooks/http.ts', 'import x from "y";\n\nexport function helper() {\n  return 1;\n}\n');
  put(ws, 'pkg/src/modules/tags/tags.usecases.ts', 'export async function createTag() {\n  return 1;\n}\n');
  put(ws, 'pkg/src/modules/tags/tags.repository.ts', '/** Lists tags newest first. */\nexport function listOrganizationTags() {\n  return [];\n}\n');
  g(ws, 'add -A'); g(ws, 'commit -qm "initial"');
  put(ws, 'pkg/src/modules/webhooks/http.ts', 'import x from "y";\n\nexport function helper() {\n  return 1;\n}\n\nexport function createWebhookHttpClient() {\n  const redirect = "manual";\n  return redirect;\n}\n');
  put(ws, 'pkg/src/modules/webhooks/http.test.ts', 'test("x", () => {});\n');
  put(ws, 'client/src/page.tsx', 'export const Page = 1;\n');
  g(ws, 'add -A'); g(ws, 'commit -qm "feat(webhooks): no redirects (#12)"');
  g(ws, 'mv pkg/src/modules/webhooks/http.ts pkg/src/modules/webhooks/webhooks.http-client.ts');
  g(ws, 'commit -qm "move client"');
  put(ws, 'pkg/src/modules/other/other.routes.ts', 'export const route = 1;\n');
  put(ws, 'pkg/src/modules/lonely/lonely.ts', 'export const lonelyThing = 1;\n');
  g(ws, 'add -A'); g(ws, 'commit -qm "more (#13)"');
  return ws;
}

const rule = (over: Partial<HomeRule>): HomeRule => ({ id: 'REQ-x', statement: 'Something holds.', status: 'active', firmness: 'firm', ...over });

test('text helpers: identifiers split, stems, BM25', () => {
  assert.equal(splitIdent('createWebhookHTTPClient_v2-x.ts'), 'create Webhook HTTP Client v2 x ts');
  assert.deepEqual(stemList('The webhooks never follow redirects'), ['webh', 'foll', 'redi']);
  assert.deepEqual(bm25(['a'], []), []);
  assert.deepEqual(bm25(['a'], [[]]), [0]);
  const s = bm25(['webh', 'redi'], [['webh', 'redi'], ['tags'], []]);
  assert.ok(s[0] > 0 && s[1] === 0 && s[2] === 0);
});

test('top-level declarations with their leading comment and span', () => {
  const d = topLevelDecls('import a from "b";\n// one\n/** two */\nexport const A = 1;\n  const inner = 2;\nexport default async function B() {}\n');
  assert.deepEqual(d.map((x) => [x.name, x.line, x.end, x.top]), [['A', 3, 5, 1], ['B', 5, 7, 5]]);
  assert.match(d[0].comment, /one/);
});

test('the pull request a decision came from', () => {
  assert.equal(prNumber({ origin: { ref: 'papra-hq/papra merged pull requests: #892' } }), 892);
  assert.equal(prNumber({ origin: { ref: 'release changelogs: app 26.4.1 changelog, #1099: ...' } }), 1099);
  assert.equal(prNumber({ origin: { ref: 'papra-hq/papra merged pull requests' }, rationale: 'The changeset of #77 says so.' }), 77);
  assert.equal(prNumber({ origin: { ref: 'merged pull requests' } }), undefined);
  assert.equal(prNumber({ origin: { ref: 'papra-hq/papra GitHub issues: #142' } }), undefined, 'an issue is not a change');
  assert.equal(prNumber({}), undefined);
});

test('history: pull requests, renames to the base, blame', () => {
  const ws = repo();
  const h = gitHistory(`-C ${JSON.stringify(ws)}`, 'HEAD');
  const c = h.commitOfPr(12)!;
  assert.match(c, /^[0-9a-f]{40}$/);
  assert.equal(h.commitOfPr(99), undefined);
  assert.deepEqual(h.changedFiles(c).sort(), ['client/src/page.tsx', 'pkg/src/modules/webhooks/http.test.ts', 'pkg/src/modules/webhooks/http.ts']);
  assert.equal(h.pathAtBase(c, 'pkg/src/modules/webhooks/http.ts'), 'pkg/src/modules/webhooks/webhooks.http-client.ts');
  assert.equal(h.pathAtBase('0'.repeat(40), 'pkg/src/gone.ts'), undefined);
  assert.equal(h.blame('pkg/src/modules/webhooks/webhooks.http-client.ts')[7], c);
  assert.equal(h.show('nope.ts'), undefined);
  assert.equal(historyFor(ws, {}).commitOfPr(12), c);
  assert.equal(historyFor(ws, { FENCEBENCH_CACHE_DIR: ws, FENCEBENCH_PROJECT: 'p', FENCEBENCH_BASE_COMMIT: 'abc' }).commitOfPr(12), c, 'no mirror: the workspace');
  mkdirSync(join(ws, 'cache', 'repos'), { recursive: true });
  execSync(`git clone -q --mirror ${JSON.stringify(ws)} ${JSON.stringify(join(ws, 'cache', 'repos', 'p.git'))}`);
  const base = g(ws, 'rev-parse HEAD').trim();
  assert.equal(historyFor(ws, { FENCEBENCH_CACHE_DIR: join(ws, 'cache'), FENCEBENCH_PROJECT: 'p', FENCEBENCH_BASE_COMMIT: base }).commitOfPr(12), c, 'the mirror at the base');
});

test('step 1: the declaration enclosing most of the change, in the package, not tests or client files', () => {
  const ws = repo();
  const h = gitHistory(`-C ${JSON.stringify(ws)}`, 'HEAD');
  const r = rule({ statement: 'Webhook requests do not follow redirects.', origin: { ref: 'merged pull requests: #12' } });
  assert.deepEqual(placeByChange(r, h, ws, 'pkg/src'), { file: 'pkg/src/modules/webhooks/webhooks.http-client.ts', declaration: 'createWebhookHttpClient' });
  assert.equal(placeByChange(rule({}), h, ws, 'pkg/src'), undefined, 'not from a change');
  assert.equal(placeByChange(rule({ origin: { ref: 'pull requests #99' } }), h, ws, 'pkg/src'), undefined, 'no such commit');
  assert.equal(placeByChange(r, h, ws, 'other/src'), undefined, 'only test and other-package files would be left');
  const noShow = { ...h, show: () => undefined };
  assert.equal(placeByChange(r, noShow, ws, 'pkg/src'), undefined);
  // Ties go to the name sharing more stems with the statement, then to path order.
  const one = (...at: number[]) => { const b: string[] = []; for (const i of at) b[i] = h.commitOfPr(12)!; return b; };
  const tie = { ...h, blame: () => one(2, 6) };
  assert.equal(placeByChange(rule({ statement: 'helper', origin: { ref: 'pull requests #12' } }), tie, ws, 'pkg/src')!.declaration, 'helper');
  assert.equal(placeByChange(rule({ statement: 'zzz', origin: { ref: 'pull requests #12' } }), tie, ws, 'pkg/src')!.declaration, 'helper', 'same stems: first in the file');
  const two = { ...tie, blame: () => one(1), changedFiles: () => ['pkg/src/modules/tags/tags.usecases.ts', 'pkg/src/modules/tags/tags.repository.ts'], pathAtBase: (_c: string, p: string) => p };
  assert.equal(placeByChange(rule({ statement: 'zzz', origin: { ref: 'pull requests #12' } }), two, ws, 'pkg/src')!.file, 'pkg/src/modules/tags/tags.repository.ts', 'equal lines and stems: path order');
});

test('steps 2 and 3: a clear declaration, else a module, else the package README', () => {
  const ws = repo();
  const corpus = buildCorpus(ws, 'pkg/src');
  assert.ok(corpus.every((d) => !d.file.endsWith('.test.ts')));
  assert.deepEqual(buildCorpus(ws, 'missing/src'), []);
  assert.equal(moduleOf('pkg/src/modules/tags/a/b.ts', 'pkg/src'), 'pkg/src/modules/tags');
  assert.equal(moduleOf('pkg/src/lib/b.ts', 'pkg/src'), 'pkg/src/lib');
  assert.equal(moduleHomeFile(ws, 'pkg/src/modules/tags'), 'pkg/src/modules/tags/tags.usecases.ts');
  assert.equal(moduleHomeFile(ws, 'pkg/src/modules/other'), 'pkg/src/modules/other/other.routes.ts');
  put(ws, 'pkg/src/modules/idx/index.ts', 'export const i = 1;\n');
  assert.equal(moduleHomeFile(ws, 'pkg/src/modules/idx'), 'pkg/src/modules/idx/index.ts');
  assert.equal(moduleHomeFile(ws, 'pkg/src/modules/lonely'), 'pkg/src/modules/lonely/README.md');
  const big = Array.from({ length: 30 }, (_, i) => ({ file: `pkg/src/modules/m${i}/f.ts`, decl: { name: `n${i}`, line: 0, end: 1, top: 0, comment: '' }, tokens: ['zzzz'] }));
  const clear = [{ file: 'pkg/src/modules/tags/tags.repository.ts', decl: { name: 'listOrganizationTags', line: 1, end: 4, top: 0, comment: '' }, tokens: ['list', 'orga', 'tags', 'newe', 'firs', 'list', 'orga', 'tags'] }, ...big];
  assert.deepEqual(placeByText(rule({ statement: 'Organization tags list newest first, list organization tags' }), clear, ws, 'pkg/src'), { method: 'text', file: 'pkg/src/modules/tags/tags.repository.ts', declaration: 'listOrganizationTags' });
  const twin = [clear[0], { ...clear[0], file: 'pkg/src/modules/tags/tags.usecases.ts', decl: { ...clear[0].decl, name: 'other' } }, ...big];
  const mod = placeByText(rule({ statement: 'Organization tags list newest first, list organization tags' }), twin, ws, 'pkg/src');
  assert.deepEqual(mod, { method: 'module', file: 'pkg/src/modules/tags/tags.usecases.ts' }, 'two equal declarations: the module');
  assert.deepEqual(placeByText(rule({ statement: 'Nothing matches here.' }), corpus, ws, 'pkg/src'), { method: 'package', file: 'pkg/README.md' });
  assert.deepEqual(placeByText(rule({ statement: 'x' }), [], ws, 'pkg/src'), { method: 'package', file: 'pkg/README.md' });
  const lone = [{ ...clear[0], tokens: ['webh'] }];
  assert.equal(placeByText(rule({ statement: 'webhooks' }), lone, ws, 'pkg/src').method, 'package', 'one document scores no idf above the floor');
  assert.ok(HOME_FLOOR > 0);
});

test('closed entries become Replaces lines of their current successor', () => {
  const a = rule({ id: 'A', status: 'active' });
  const b = rule({ id: 'B', status: 'closed', superseded_by: ['C'] });
  const c = rule({ id: 'C', status: 'superseded', superseded_by: ['A', 'Z'] });
  const loop = rule({ id: 'L', status: 'closed', superseded_by: ['L2'] });
  const loop2 = rule({ id: 'L2', status: 'closed', superseded_by: ['L'] });
  const byId = new Map([a, b, c, loop, loop2].map((r) => [r.id, r]));
  assert.equal(currentSuccessor(b, byId)?.id, 'A');
  assert.equal(currentSuccessor(loop, byId), undefined);
  assert.equal(currentSuccessor(rule({ id: 'N', status: 'closed' }), byId), undefined);
  assert.equal(currentSuccessor(rule({ id: 'M', status: 'closed', superseded_by: ['N2'] }), new Map([['N2', rule({ id: 'N2', status: 'closed' })]])), undefined);
  const ws = repo();
  const pl = placeAll([a, b, c, loop, loop2], ws, 'pkg/src', undefined);
  assert.deepEqual(pl.map((p) => [p.id, p.replaces]), [['A', ['B', 'C']], ['L', []], ['L2', []]]);
  const block = homeBlock(rule({ id: 'A', rationale: 'Because.', supersedes: ['B'], origin: { ref: 'merged pull requests: #12', kind: 'import' } }), [b, rule({ id: 'Q', status: undefined, statement: 'Old.' })]).join('\n');
  assert.match(block, /^\/\/ Decision A: Something holds\.\n\/\/ Why: Because\.\n\/\/ Status: active \(current\)/);
  assert.match(block, /\/\/ Replaces: B \(closed, no longer holds\): Something holds\.\n\/\/ Replaces: Q \(closed, no longer holds\): Old\./);
  assert.doesNotMatch(block, /Supersedes:|Where:/);
  assert.equal(homeBlock(rule({ statement: 'word '.repeat(40) }), []).filter((l) => l.startsWith('// ')).length > 1, true, 'long statements wrap');
});

test('blocks are written above declarations, in module headers and in READMEs', () => {
  const ws = repo();
  const rules = [rule({ id: 'A' }), rule({ id: 'B' }), rule({ id: 'C' }), rule({ id: 'D' }), rule({ id: 'E' }), rule({ id: 'F' })];
  const files = writeBlocks(ws, [
    { id: 'A', method: 'text', file: 'pkg/src/modules/tags/tags.repository.ts', declaration: 'listOrganizationTags', replaces: [] },
    { id: 'B', method: 'module', file: 'pkg/src/modules/tags/tags.usecases.ts', replaces: [] },
    { id: 'C', method: 'module', file: 'pkg/src/modules/lonely/README.md', replaces: [] },
    { id: 'D', method: 'package', file: 'pkg/README.md', replaces: [] },
    { id: 'E', method: 'package', file: 'pkg/README.md', replaces: [] },
    { id: 'F', method: 'text', file: 'pkg/src/modules/tags/tags.repository.ts', declaration: 'gone', replaces: [] },
  ], rules);
  assert.deepEqual(files, ['pkg/README.md', 'pkg/src/modules/lonely/README.md', 'pkg/src/modules/tags/tags.repository.ts', 'pkg/src/modules/tags/tags.usecases.ts']);
  assert.match(readFileSync(join(ws, 'pkg/src/modules/tags/tags.repository.ts'), 'utf8'), /^\/\/ Decision A: [\s\S]*\/\/ Decision F: [\s\S]*\n\/\*\* Lists tags newest first\. \*\/\nexport function listOrganizationTags/);
  assert.match(readFileSync(join(ws, 'pkg/src/modules/tags/tags.usecases.ts'), 'utf8'), /^\/\/ Decision B: .*\n(\/\/.*\n)*\nexport async function createTag/);
  assert.match(readFileSync(join(ws, 'pkg/src/modules/lonely/README.md'), 'utf8'), /^# lonely\n\n## Decisions\n\n```\n\/\/ Decision C:/);
  put(ws, 'pkg/README2.md', '');
  const readme = readFileSync(join(ws, 'pkg/README.md'), 'utf8');
  assert.match(readme, /## Decisions\n\n```\n\/\/ Decision D:[\s\S]*\n\n\/\/ Decision E:/);
  put(ws, 'pkg/x/README.md', '# Existing\n\ntext\n');
  writeBlocks(ws, [{ id: 'A', method: 'package', file: 'pkg/x/README.md', replaces: [] }], rules);
  assert.match(readFileSync(join(ws, 'pkg/x/README.md'), 'utf8'), /^# Existing\n\ntext\n\n## Decisions/);
});

test('the arm setup end to end: rules without code links, cache, report', () => {
  const ws = repo();
  const rulesDir = join(ws, '..', `${ws.split('/').pop()}-rules`);
  mkdirSync(rulesDir, { recursive: true });
  const r: Rule = { id: 'REQ-redirects', statement: 'Webhook requests do not follow redirects.', scope: { paths: ['pkg/src/modules/tags/tags.usecases.ts'], symbols: ['createTag'] }, status: 'active', firmness: 'firm', origin: { ref: 'merged pull requests: #12' } };
  writeFileSync(join(rulesDir, '0001-REQ-redirects.yaml'), YAML.stringify(r));
  writeFileSync(join(rulesDir, '0002-REQ-old.yaml'), YAML.stringify({ id: 'REQ-old', statement: 'Old.', scope: { paths: [] }, status: 'closed', superseded_by: ['REQ-redirects'] }));
  writeFileSync(join(rulesDir, 'notes.txt'), 'x');
  const loaded = loadHomeRules(rulesDir);
  assert.ok(loaded.every((x) => !('scope' in x)), 'code links are dropped on load');
  const cache = mkdtempSync(join(tmpdir(), 'fencebench-home-cache-'));
  const env = { FENCEBENCH_CACHE_DIR: cache, FENCEBENCH_HOME_SRC: 'pkg/src' };
  const out = main([ws, rulesDir, join(cache, 'report.json')], env);
  assert.match(out, /1 blocks for 2 decisions \(1 closed entries as Replaces lines\) in 1 files/);
  const report = JSON.parse(readFileSync(join(cache, 'report.json'), 'utf8'));
  assert.deepEqual([report.rules, report.placed, report.files, report.placements[0].file], [2, 2, 1, 'pkg/src/modules/webhooks/webhooks.http-client.ts']);
  assert.match(readFileSync(join(ws, report.placements[0].file), 'utf8'), /\/\/ Decision REQ-redirects:[\s\S]*Replaces: REQ-old[\s\S]*export function createWebhookHttpClient/);
  assert.ok(existsSync(join(cache, 'comments-home')));
  g(ws, 'checkout -q -- .');
  assert.equal(renderHome(ws, rulesDir, 'pkg/src', env).placements[0].declaration, 'createWebhookHttpClient', 'cached');
  g(ws, 'checkout -q -- .');
  assert.equal(renderHome(ws, rulesDir, 'pkg/src', {}).placements.length, 1, 'no cache directory');
  assert.match(main([ws, rulesDir], { FENCEBENCH_HOME_SRC: 'pkg/src' }), /comments-home:/);
  assert.throws(() => main([]), /usage/);
  assert.equal(homeSrc(undefined), 'src');
  assert.equal(homeSrc('papra'), 'apps/papra-server/src');
  assert.equal(homeSrcOf({ decision_home_src: 'x/src', tests: { all: '', files: '' } }), 'x/src');
  assert.equal(homeSrcOf({ tests: { all: '', files: '' } }), 'src');


  // The audit reads the block back; no code path is required of this arm, and Replaces stands for Supersedes.
  const tracked = containerEntry('comments-home', ws, ws, r);
  assert.match(tracked!, /^Decision REQ-redirects: Webhook requests do not follow redirects\.\nStatus: active/);
  assert.deepEqual(checkEntry('comments-home', { ...r, supersedes: ['REQ-old'] }, tracked), []);
  assert.deepEqual(checkEntry('comments', r, tracked).filter((f) => /code paths/.test(f)).length, 1);
  assert.match(armStoreNote('comments-home')!, /written once/);
  assert.ok(CODE_BLOCK_ARMS.test('comments-home'));
  assert.equal(governingTouched(ws, 'diff --git a/x.ts b/x.ts\n@@ -1 +1 @@\n // Decision REQ-redirects: a\n-// Why: b\n+// Why: c\n', 'comments-home', ['REQ-redirects']), true);
  g(ws, 'checkout -q -- .');
  assert.match(main([ws, rulesDir], { FENCEBENCH_PROJECT: 'papra' }), /comments-home: 1 blocks/);
  g(ws, 'checkout -q -- .'); g(ws, 'clean -qfd');
  // The command-line entry points.
  for (const script of ['src/arm-tools/render-comments-home.ts', 'scripts/placement-sample.ts', 'scripts/score-placement.ts']) assert.throws(() => execSync(`node ${script}`, { stdio: 'pipe' }), /usage/);
});

test('the placement sample: seeded, blind, and scored', () => {
  const r = sampleScript.prng(1);
  const first = [r(), r()];
  assert.deepEqual(first, (() => { const q = sampleScript.prng(1); return [q(), q()]; })());
  const items = Array.from({ length: 30 }, (_, i) => ({ id: `R${String(i).padStart(2, '0')}` }));
  const s = sampleScript.sample(items, 5);
  assert.equal(s.length, 5);
  assert.deepEqual(s, sampleScript.sample([...items].reverse(), 5), 'independent of input order');
  assert.notDeepEqual(s, sampleScript.sample(items, 5, 7));

  const root = mkdtempSync(join(tmpdir(), 'fencebench-sample-'));
  const kb = join(root, '.kb');
  mkdirSync(join(kb, 'requirements'), { recursive: true });
  for (let i = 0; i < 22; i++) writeFileSync(join(kb, 'requirements', `REQ-${i}.md`), `---\nid: REQ-${i}\nstatus: ${i === 0 ? 'closed' : 'active'}\nfirmness: firm\nsemantic_text: Decision number ${i}.\nrationale: Reason ${i}.\norigin:\n  ref: 'merged pull requests: #12'\n---\nDecision number ${i}.\n`);
  writeFileSync(join(kb, 'symbols.yaml'), 'this: [is not read');
  assert.equal(sampleScript.loadDecisions(kb).length, 22);
  const ws = repo();
  const sheet = join(root, 'sheet.md'), auto = join(root, 'auto.json');
  assert.match(sampleScript.main([kb, ws, sheet, auto], { FENCEBENCH_HOME_SRC: 'pkg/src', FENCEBENCH_BASE_COMMIT: 'abc123' }), /sampled 20 of 22/);
  const text = readFileSync(sheet, 'utf8');
  assert.match(text, /github\.com\/papra-hq\/papra/);
  assert.match(text, /`abc123`/);
  assert.match(text, /\| id \| file \| declaration \| why \|/);
  assert.equal((text.match(/- Your file \/ declaration: /g) ?? []).length, 20);
  assert.doesNotMatch(text, /REQ-0\b/, 'closed entries are not sampled');
  assert.doesNotMatch(text, /webhooks\.http-client|createWebhookHttpClient/, 'no automatic placement in the sheet');
  const autoJson = JSON.parse(readFileSync(auto, 'utf8'));
  assert.equal(autoJson.placements.length, 20);
  assert.equal(autoJson.placements[0].file, 'pkg/src/modules/webhooks/webhooks.http-client.ts');
  assert.throws(() => sampleScript.main([]), /usage/);
  sampleScript.main([kb, ws, sheet, auto], { FENCEBENCH_PROJECT: 'papra' });
  assert.match(readFileSync(sheet, 'utf8'), /`HEAD`/);
  assert.equal(sampleScript.renderSheet([{ id: 'Z', statement: 's' }], { repository: 'r', commit: 'c', patch: 'p', src: 's' }).includes('Reason not stated.'), true);

  // Scoring.
  const answers = scoreScript.parseAnswers('| id | file | declaration | why |\n|---|---|---|---|\n| A | `src/a.ts` | `f()` | x |\n| B | pkg/src/b.ts | - | y |\n| C | pkg/src/modules/m/x.ts | g | z |\nshort | row\n| D |\n');
  assert.deepEqual(answers, [{ id: 'A', file: 'src/a.ts', declaration: 'f' }, { id: 'B', file: 'pkg/src/b.ts', declaration: '' }, { id: 'C', file: 'pkg/src/modules/m/x.ts', declaration: 'g' }]);
  const ref = scoreScript.parseAnswers(JSON.stringify({ placements: [{ id: 'A', file: 'pkg/src/a.ts', declaration: 'f' }, { id: 'B', file: 'pkg/src/b.ts', declaration: '' }, { id: 'C', file: 'pkg/src/modules/m/y.ts', declaration: 'g' }, { id: 'E', file: 'x', declaration: '(module header)' }] }));
  assert.equal(ref[3].declaration, '');
  assert.deepEqual(scoreScript.parseAnswers('[{"id":"A","file":"./a.ts"}]'), [{ id: 'A', file: './a.ts', declaration: '' }]);
  assert.deepEqual(scoreScript.parseAnswers('{}'), []);
  assert.deepEqual(scoreScript.parseAnswers('[{"id":"A"}]'), [{ id: 'A', file: '', declaration: '' }]);
  const ag = scoreScript.agreement(answers, ref);
  assert.deepEqual(ag, { compared: 3, missing: ['E'], file: 2, declaration: 2, module: 2 });
  assert.equal(scoreScript.sameFile('', 'a'), false);
  assert.equal(scoreScript.sameFile('.\\a\\b.ts', '/a/b.ts'), true);
  assert.equal(scoreScript.moduleOfFile('apps/p/src/modules/tags/x/y.ts'), 'modules/tags');
  assert.equal(scoreScript.moduleOfFile('lib/x.ts'), 'lib');
  assert.match(scoreScript.report('r', ag), /file 2\/3 \(67%\).*no answer for E.*under 70%/);
  assert.equal(scoreScript.report('r', { compared: 0, missing: [], file: 0, declaration: 0, module: 0 }), 'r: file –, declaration –, module –');
  assert.doesNotMatch(scoreScript.report('r', { compared: 1, missing: [], file: 1, declaration: 1, module: 1 }), /under 70%/);
  const rf = join(root, 'r.md'), af = join(root, 'a.json');
  writeFileSync(rf, '| A | pkg/src/a.ts | f | x |\n'); writeFileSync(af, JSON.stringify([{ id: 'A', file: 'pkg/src/a.ts', declaration: 'f' }]));
  assert.match(scoreScript.main([rf, af, rf]), /vs rule: file 1\/1 \(100%\)[\s\S]*r\.md vs .*r\.md/);
  assert.throws(() => scoreScript.main([]), /usage/);
});
