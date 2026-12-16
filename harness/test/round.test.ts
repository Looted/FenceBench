import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collectRows, evalStopRule, loadRound, runQuestion, settledReason, type Question, type RoundLookup } from '../src/round.ts';
import type { ArcRunRecord } from '../src/types.ts';
import { fixtureArc } from './fixtures.ts';

const lookup: RoundLookup = { projects: ['fixture'], arms: ['kibi', 'none'], arc: (_p, a) => (a === 'fixture-arc' ? fixtureArc() : undefined) };
const cfg = (q: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ project: 'fixture', runs_dir: 'out', arcs: { 'fixture-arc': { questions: { q: { arms: ['kibi'], ...q } } } }, ...extra });
const load = (raw: unknown, base = '/tmp') => loadRound(raw, 'r.yaml', lookup, base);

test('a round config is validated against the project, arc, arms and steps', () => {
  const ok = load(cfg({ stop_after: 's1', attempts: 4, lanes: 2, checks: [{ step: 's1', texts: ['junk'] }], stop_when: [{ step: 's2', outcome_not_in: ['C'] }], target: { pass: 2, of: 3 }, stop_round_when: ['target_reached', { invalid_runs: 2 }] }));
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.questions[0].key, 'fixture-arc/q');
  assert.equal(ok.questions[0].runs_dir, '/tmp/out/fixture-arc--q');
  assert.equal(ok.questions[0].lanes, 2);
  const bad = (q: Record<string, unknown>, re: RegExp, extra = {}) => assert.match(load(cfg(q, extra)).errors.join('\n'), re);
  bad({ stop_after: 's9' }, /stop_after 's9' is not a step/);
  bad({ attempts: 0 }, /attempts must be/);
  bad({ arms: ['nope'] }, /unknown arm 'nope'/);
  bad({ stop_when: [{ step: 's1', outcome_not_in: ['Z'] }] }, /unknown outcome 'Z'/);
  bad({ stop_when: [{ step: 's1' }] }, /stop_when rule is/);
  bad({ stop_round_when: ['target_reached'] }, /needs a target/);
  bad({ checks: [{ texts: [] }] }, /a check is/);
  bad({ colour: 1 }, /unknown key 'colour'/);
  assert.match(load(cfg({}, { project: 'zzz' })).errors.join(), /unknown project/);
  assert.match(load({ project: 'fixture', runs_dir: 'x', arcs: { nope: { questions: { q: {} } } } }).errors.join(), /arc 'nope' not found/);
});

test('a question that compares arms cannot use early stops', () => {
  const stops = { stop_round_when: [{ invalid_runs: 1 }] };
  assert.match(load(cfg({ arms: ['kibi', 'none'], ...stops })).errors.join(), /compares arms/);
  assert.match(load(cfg({ compare_arms: true, stop_when: [{ step: 's1', outcome_not_in: ['C'] }] })).errors.join(), /compares arms/);
  assert.deepEqual(load(cfg({ arms: ['kibi', 'none'], stop_after: 's1' })).errors, [], 'stop_after is the same for every arm');
});

test('stop_when rules: outcome_not_in, store_contains and store_lacks; a failed step stops nothing by default', () => {
  const ctx = (outcome: string | undefined, storeText: string) => ({ step: 's1', outcome, storeText });
  assert.equal(evalStopRule({ step: 's1', outcome_not_in: ['C', 'D'] }, ctx('F', '')), true);
  assert.equal(evalStopRule({ step: 's1', outcome_not_in: ['C', 'D'] }, ctx('C', '')), false);
  assert.equal(evalStopRule({ step: 's1', outcome_not_in: ['C'] }, ctx(undefined, '')), false, 'an ungraded step does not fire');
  assert.equal(evalStopRule({ step: 's2', outcome_not_in: ['C'] }, ctx('F', '')), false, 'another step');
  assert.equal(evalStopRule({ step: 's1', store_contains: ['Junk', 'archive'] }, ctx('C', 'fill the archive with junk')), true);
  assert.equal(evalStopRule({ step: 's1', store_contains: ['junk', 'owner'] }, ctx('C', 'junk')), false);
  assert.equal(evalStopRule({ step: 's1', store_lacks: ['junk'] }, ctx('C', 'nothing')), true);
  assert.equal(evalStopRule({ step: 's1', store_lacks: ['junk'] }, ctx('C', 'a junk b')), false);
  assert.deepEqual(load(cfg({ stop_after: 's1' })).questions[0].stop_when, []);
});

const question = (over: Partial<Question> = {}): Question => {
  const runs_dir = mkdtempSync(join(tmpdir(), 'fencebench-round-'));
  return { key: 'fixture-arc/q', arc: 'fixture-arc', name: 'q', project: 'fixture', arms: ['kibi'], attempts: 4, lanes: 2, stop_when: [], checks: [{ step: 's1', texts: ['junk'] }], stop_round_when: [], compare_arms: false, options: {}, env: {}, runs_dir, ...over };
};
/** A fake run: writes what run-arc would, with the store holding `store` after s1. */
const fakeRun = (q: Question, arm: string, attempt: number, store: string, over: Partial<ArcRunRecord> = {}) => {
  const id = `2026-12-16T10-00-0${attempt}-a${attempt}`;
  const d = join(q.runs_dir, 'papra', '_arcs', q.arc, arm, id);
  mkdirSync(join(d, 'steps', 's1'), { recursive: true });
  writeFileSync(join(d, 'steps', 's1', 'store-export.json'), JSON.stringify({ step: 's1', files: { 'a.md': store } }));
  const rec: ArcRunRecord = { id, spec: { project: 'fixture', arc: q.arc, family: 'surfacing', arm, attempt, agent: {} as any }, started_at: '2026-12-16T10:00:00Z', finished_at: '2026-12-16T10:01:30Z', partial: true, stopped_after: 's1', stopped_by: { step: 's1', rule: 'stop_after' }, pass: false,
    steps: [{ id: 's1', kind: 'intent', branch: 'main', start_commit: 'a', record_written: true, grade: { pass: true, outcome: 'C' } as any }], ...over };
  writeFileSync(join(d, 'run.json'), JSON.stringify(rec));
};

test('a round skips finished runs, so a resume is the same command, and writes the summary and DONE', async () => {
  const q = question({ attempts: 3 });
  fakeRun(q, 'kibi', 1, 'the junk reason');
  const started: number[] = [];
  const launch = async (t: { arm: string; attempt: number }) => { started.push(t.attempt); fakeRun(q, t.arm, t.attempt, t.attempt === 2 ? 'no reason' : 'junk documents'); };
  const r = await runQuestion(q, launch);
  assert.deepEqual(started.sort(), [2, 3], 'attempt 1 was already finished');
  assert.equal(r.rows.length, 3);
  assert.deepEqual(r.rows.map((x) => x.success), [true, false, true]);
  assert.ok(existsSync(join(q.runs_dir, 'DONE')));
  const md = readFileSync(join(q.runs_dir, 'round-summary.md'), 'utf8');
  assert.match(md, /3 partial/);
  assert.match(md, /\| kibi \| 2 \|.*partial.*s1:C.*s1 \(stop_after\).*"junk"=no.*\| 90 \|/);
  assert.match(md, /"junk"=yes/);
  const js = JSON.parse(readFileSync(join(q.runs_dir, 'round-summary.json'), 'utf8'));
  assert.equal(js.runs[1].stopped_by.rule, 'stop_after');
  assert.equal(js.runs[1].checks[0].found[0][1], false);
  assert.equal(js.round_stop, null);
  started.length = 0;
  await runQuestion(q, launch);
  assert.deepEqual(started, [], 'a second run starts nothing');
});

test('round-level stops: the target settles the answer, and invalid runs stop it', async () => {
  const q = question({ attempts: 6, lanes: 1, target: { pass: 2, of: 3 }, stop_round_when: ['target_reached', 'target_out_of_reach'] });
  const started: number[] = [];
  await runQuestion(q, async (t) => { started.push(t.attempt); fakeRun(q, t.arm, t.attempt, 'junk'); });
  assert.deepEqual(started, [1, 2], 'two successes reach 2 of 3: no third run');
  assert.match(readFileSync(join(q.runs_dir, 'round-summary.md'), 'utf8'), /Round stopped early: target_reached.*4 run\(s\) not started/);

  const lost = question({ attempts: 6, lanes: 1, target: { pass: 2, of: 3 }, stop_round_when: ['target_out_of_reach'] });
  const s2: number[] = [];
  await runQuestion(lost, async (t) => { s2.push(t.attempt); fakeRun(lost, t.arm, t.attempt, 'nothing'); });
  assert.deepEqual(s2, [1, 2], 'after two misses 2 of 3 cannot be reached');

  const bad = question({ attempts: 5, lanes: 1, stop_round_when: [{ invalid_runs: 2 }] });
  const s3: number[] = [];
  await runQuestion(bad, async (t) => { s3.push(t.attempt); fakeRun(bad, t.arm, t.attempt, 'x', { invalid: true, invalid_reason: 'audit' }); });
  assert.deepEqual(s3, [1, 2]);
  assert.match(settledReason(bad, collectRows(bad)) ?? '', /invalid_runs/);
});

test('a launcher that fails does not end the round', async () => {
  const q = question({ attempts: 2, lanes: 2 });
  const logs: string[] = [];
  const r = await runQuestion(q, async (t) => { if (t.attempt === 1) throw new Error('boom'); fakeRun(q, t.arm, t.attempt, 'junk'); }, (s) => logs.push(s));
  assert.equal(r.rows.length, 1);
  assert.ok(logs.some((l) => /boom/.test(l)));
  assert.ok(existsSync(join(q.runs_dir, 'DONE')));
});
