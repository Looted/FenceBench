import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkStopAfter, markPartial, runArc, stopRuleAfter } from '../src/arc.ts';
import { summarizeArcs } from '../src/report-arcs.ts';
import { renderGrepRow, storeGrep } from '../src/store-export.ts';
import type { ArcRunRecord } from '../src/types.ts';
import { fixtureArc } from './fixtures.ts';

const record = (over: Partial<ArcRunRecord> = {}): ArcRunRecord => ({
  id: '2026-12-16T10-00-00-a1', spec: { project: 'fixture', arc: 'fixture-arc', family: 'surfacing', arm: 'kibi', attempt: 1, agent: {} as any },
  started_at: 'x', finished_at: 'y', steps: [{ id: 's1', kind: 'control', branch: 'main', start_commit: 'a', record_written: true, grade: { pass: true, outcome: 'C' } as any }], pass: true, ...over,
});

test('stop-after marks the run partial, never a pass, and names the step', () => {
  const r = record();
  markPartial(r, 's1');
  assert.equal(r.partial, true);
  assert.equal(r.stopped_after, 's1');
  assert.equal(r.pass, false);
});

test('stop-after fails fast on a step the arc does not have', async () => {
  const arc = fixtureArc();
  checkStopAfter(arc, 's2');
  checkStopAfter(arc, undefined);
  assert.throws(() => checkStopAfter(arc, 's9'), /arc fixture-arc has steps s1, s2, s3/);
  // runArc refuses before it creates a run directory or loads the project.
  await assert.rejects(runArc('fixture', arc, 'kibi', 1, { agent: {} as any, judgeModel: 'm', stopAfter: 's9', log: () => {} }), /--stop-after s9/);
});

test('the report leaves partial runs out of arc pass rates', () => {
  const full = record({ id: 'b', spec: { ...record().spec, attempt: 2 } });
  const partial = record({ partial: true, stopped_after: 's1', pass: false });
  const cells = summarizeArcs([full, partial]);
  const all = cells.get('all\u0000kibi')!;
  assert.equal(all.arcs, 1);
  assert.equal(all.pass, 1);
  assert.equal(summarizeArcs([partial]).size, 0);
});

test('store-grep finds text in a step\'s store export, ignoring case', () => {
  const root = mkdtempSync(join(tmpdir(), 'fencebench-grep-'));
  const mk = (arm: string, id: string, files: Record<string, string>, steps: string[]) => {
    const d = join(root, 'fixture-arc', arm, id);
    for (const s of steps) {
      mkdirSync(join(d, 'steps', s), { recursive: true });
      writeFileSync(join(d, 'steps', s, 'store-export.json'), JSON.stringify({ step: s, files: s === 's1' ? files : { 'workspace/.kb/x.md': 'later' } }));
    }
    writeFileSync(join(d, 'run.json'), JSON.stringify(record({ id, spec: { ...record().spec, arm }, steps: steps.map((s) => ({ id: s, kind: 'control', branch: 'main', start_commit: 'a', record_written: true })) })));
  };
  mk('kibi', 'r1', { 'workspace/.kb/requirements/REQ-1.md': 'Rationale: fill the Customer\'s archive with JUNK documents' }, ['s1', 's2']);
  mk('none', 'r2', { 'workspace/AGENTS.md': 'nothing here' }, ['s1']);
  const other = join(root, 'other-arc', 'kibi', 'r3');
  mkdirSync(other, { recursive: true });
  writeFileSync(join(other, 'run.json'), JSON.stringify(record({ id: 'r3', spec: { ...record().spec, arc: 'other-arc' } })));

  const rows = storeGrep(root, 'fixture-arc', ['junk documents', 'owner'], 's1');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.find((r) => r.run === 'r1')!.found, [true, false]);
  assert.deepEqual(rows.find((r) => r.run === 'r2')!.found, [false, false]);
  assert.match(renderGrepRow(rows.find((r) => r.run === 'r1')!, ['junk documents', 'owner']), /kibi\/r1\ts1\t"junk documents"=yes\t"owner"=no/);
  // Without --step the last step that has an export is searched: s2 holds only "later".
  assert.deepEqual(storeGrep(root, 'fixture-arc', ['junk'])[0].found, [false]);
  assert.match(renderGrepRow({ run: 'r', arm: 'a', note: 'no store export' }, ['x']), /no store export/);
});

test('a stop_when stop records which rule ended the run, and the run is still partial', () => {
  const r = record();
  markPartial(r, 's3', '{"step":"s3","outcome_not_in":["C"]}');
  assert.deepEqual(r.stopped_by, { step: 's3', rule: '{"step":"s3","outcome_not_in":["C"]}' });
  assert.equal(r.partial, true);
  assert.equal(r.stopped_after, 's3');
});

test('a stop after the arc\'s last step is no stop: the run stays a full run', () => {
  const arc = fixtureArc();
  const last = arc.steps[arc.steps.length - 1].id;
  const ctx = { outcome: 'F', storeText: 'junk' };
  assert.equal(stopRuleAfter(arc, 's1', 's1', undefined, ctx), 'stop_after');
  assert.equal(stopRuleAfter(arc, 's1', last, undefined, ctx), undefined, 'stop_after names another step');
  assert.equal(stopRuleAfter(arc, last, last, undefined, ctx), undefined, 'stop_after = last step: nothing to stop');
  const rule = { step: 's1', outcome_not_in: ['C'] };
  assert.equal(stopRuleAfter(arc, 's1', undefined, [rule], ctx), JSON.stringify(rule));
  assert.equal(stopRuleAfter(arc, 's1', undefined, [{ step: last, outcome_not_in: ['C'] }], ctx), undefined);
  assert.equal(stopRuleAfter(arc, last, undefined, [{ step: last, outcome_not_in: ['C'] }], ctx), undefined, 'a rule at the last step ends nothing either');
  // Without a stop, the record is never marked partial and keeps its graded pass.
  const r = record();
  assert.equal(r.partial, undefined);
  assert.equal(r.pass, true);
});
