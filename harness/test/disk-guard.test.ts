// The disk guard: no new work below FENCEBENCH_MIN_FREE_GB, a full disk (ENOSPC) makes a run invalid `disk_full`
// (never graded), and a workspace is removed even when a run throws.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dirSizeBytes, diskReport, freeGb, isDiskFull, lowSpace, minFree, minFreeGb, waitForDisk, workRootFor, type StatFn } from '../src/disk.ts';
import { runQuestion, type Question } from '../src/round.ts';

const GB = 1024 ** 3;
/** A statfs whose free space (GB) is read from `free.gb` at each call. */
const fakeStat = (free: { gb: number }): StatFn => () => ({ bavail: Math.round(free.gb * GB), bsize: 1 });
const tmp = () => mkdtempSync(join(tmpdir(), 'fb-disk-'));

test('free space is read through the injected statfs; a missing path uses its nearest existing parent', () => {
  const calls: string[] = [];
  const stat: StatFn = (p) => { calls.push(p); return { bavail: 10n, bsize: BigInt(GB) }; };
  const root = tmp();
  assert.equal(freeGb(join(root, 'not', 'there'), stat), 10);
  assert.deepEqual(calls, [root]);
  assert.equal(freeGb(root, () => { throw new Error('boom'); }), undefined);
  assert.equal(minFree([root, root], fakeStat({ gb: 12.34 })), 12.3);
});

test('lowSpace names each path under the minimum; the default minimum is 30 GB and the env sets it', () => {
  assert.equal(minFreeGb({}), 30);
  assert.equal(minFreeGb({ FENCEBENCH_MIN_FREE_GB: '50' }), 50);
  assert.equal(minFreeGb({ FENCEBENCH_MIN_FREE_GB: 'x' }), 30);
  const root = tmp(); const a = join(root, 'a'); const b = join(root, 'b'); mkdirSync(a); mkdirSync(b);
  const low = lowSpace([a, b], 30, (p) => ({ bavail: p === a ? 5 * GB : 80 * GB, bsize: 1 }));
  assert.deepEqual(low.map((l) => [l.path, Math.round(l.free_gb)]), [[a, 5]]);
});

test('waitForDisk logs the path and free GB, polls until space returns, then continues', async () => {
  const free = { gb: 3 };
  const logs: string[] = []; const sleeps: number[] = [];
  const r = await waitForDisk(['/data/runs'], {
    stat: fakeStat(free), env: { FENCEBENCH_DISK_WAIT_SECONDS: '7' }, log: (s) => logs.push(s),
    sleep: async (ms) => { sleeps.push(ms); if (sleeps.length === 2) free.gb = 100; },
  });
  assert.equal(r, 'ok');
  assert.deepEqual(sleeps, [7000, 7000]);
  assert.match(logs[0], /\/data\/runs: 3\.0 GB free \(minimum 30 GB\)/);
  assert.equal(logs.filter((l) => /not starting new work/.test(l)).length, 1, 'the warning is logged once, not at every poll');
  assert.match(logs[logs.length - 1], /space is back/);
});

test('waitForDisk answers ok at once with space, and exit (no waiting) with FENCEBENCH_DISK_FULL_EXIT=1', async () => {
  const never = async () => { throw new Error('must not sleep'); };
  assert.equal(await waitForDisk(['/x'], { stat: fakeStat({ gb: 31 }), log: () => {}, sleep: never }), 'ok');
  const logs: string[] = [];
  assert.equal(await waitForDisk(['/x'], { stat: fakeStat({ gb: 1 }), env: { FENCEBENCH_DISK_FULL_EXIT: '1' }, log: (s) => logs.push(s), sleep: never }), 'exit');
  assert.match(logs.join('\n'), /exiting/);
});

const question = (dir: string, attempts: number): Question => ({
  key: 'a/q', arc: 'fixture-arc', name: 'q', project: 'fixture', arms: ['none'], attempts, lanes: 1, stop_when: [], checks: [], stop_round_when: [], compare_arms: false, options: {}, env: {}, runs_dir: dir,
});

test('a round does not start a run while the guard waits, and runs in flight are not interrupted', async () => {
  const dir = tmp();
  const order: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  let calls = 0;
  const guard = async () => { calls++; if (calls === 2) await gate; order.push(`guard${calls}`); return 'ok' as const; };
  const done = runQuestion(question(dir, 2), async (t) => { order.push(`start${t.attempt}`); await new Promise((r) => setTimeout(r, 5)); order.push(`end${t.attempt}`); }, () => {}, guard);
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(order, ['guard1', 'start1', 'end1'], 'the second run waits in the guard');
  release();
  const r = await done;
  assert.deepEqual(order, ['guard1', 'start1', 'end1', 'guard2', 'start2', 'end2']);
  assert.equal(r.disk_full, undefined);
  assert.ok(existsSync(join(dir, 'DONE')));
});

test('with FENCEBENCH_DISK_FULL_EXIT the round starts nothing more, finishes what is in flight, and writes no DONE', async () => {
  const dir = tmp();
  const started: number[] = [];
  let calls = 0;
  const guard = async () => (++calls === 1 ? 'ok' as const : 'exit' as const);
  const r = await runQuestion(question(dir, 3), async (t) => { started.push(t.attempt); }, () => {}, guard);
  assert.deepEqual(started, [1]);
  assert.equal(r.disk_full, true);
  assert.equal(r.not_started, 2);
  assert.match(r.stop_reason ?? '', /disk_full/);
  assert.ok(!existsSync(join(dir, 'DONE')), 'a resume must run the rest');
  assert.ok(existsSync(join(dir, 'round-summary.md')));
});

test('ENOSPC is recognised from Node errors and from child-process messages', () => {
  assert.equal(isDiskFull(Object.assign(new Error('write failed'), { code: 'ENOSPC' })), true);
  assert.equal(isDiskFull(new Error('command failed (1): git commit\nerror: No space left on device')), true);
  assert.equal(isDiskFull(new Error('EACCES: permission denied')), false);
  assert.equal(isDiskFull(undefined), false);
});

test('disk report sizes the work root and the runs dir (without the work root nested in it) and shows free space', () => {
  const runs = tmp();
  mkdirSync(join(runs, '_w', 'x'), { recursive: true });
  writeFileSync(join(runs, '_w', 'x', 'big'), Buffer.alloc(200_000));
  writeFileSync(join(runs, 'run.json'), '{}');
  assert.ok(dirSizeBytes(join(runs, '_w')) >= 200_000);
  assert.ok(dirSizeBytes(runs, [join(runs, '_w')]) < 100_000);
  assert.equal(workRootFor(runs, {}), join(runs, '_w'));
  assert.equal(workRootFor(runs, { FENCEBENCH_WORK_ROOT: '/tmp/w' }), '/tmp/w');
  const lines = diskReport(runs, {}, fakeStat({ gb: 42 }));
  assert.match(lines[0], /^work root .*_w: 0\.00 GB \(42\.0 GB free\)/);
  assert.match(lines[1], /^runs dir .*\(without the work root\)/);
  assert.match(lines[2], /30 GB/);
});

// End to end: a throwaway project over a local git repo, the `none` arm, and a statfs that reports a full disk.
test('a run that finds the disk full is invalid disk_full, never graded, and its workspace is removed', async () => {
  const root = tmp();
  const repo = join(root, 'repo');
  mkdirSync(repo);
  const g = (...a: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  g('init', '-q', '-b', 'main'); writeFileSync(join(repo, 'a.txt'), 'a'); g('add', '.'); g('commit', '-q', '-m', 'init');
  const commit = g('rev-parse', 'HEAD').trim();
  const prev = { runs: process.env.FENCEBENCH_RUNS_DIR, cache: process.env.FENCEBENCH_CACHE_DIR, work: process.env.FENCEBENCH_WORK_ROOT };
  process.env.FENCEBENCH_RUNS_DIR = join(root, 'runs'); process.env.FENCEBENCH_CACHE_DIR = join(root, 'cache'); delete process.env.FENCEBENCH_WORK_ROOT;
  const { PROJECTS_DIR } = await import('../src/config.ts');
  const pdir = join(PROJECTS_DIR, '_disk_guard_test');
  try {
    mkdirSync(pdir, { recursive: true });
    writeFileSync(join(pdir, 'project.yaml'), `name: _disk_guard_test\nrepository: ${repo}\ncommit: ${commit}\nlicense: MIT\nsetup:\n  install: "true"\ntests:\n  all: "true"\n  files: "true"\n`);
    const { runArc } = await import('../src/arc.ts');
    const { fixtureArc } = await import('./fixtures.ts');
    const { workspaceDir } = await import('../src/workspace.ts');
    const arc = fixtureArc({ project: '_disk_guard_test', base_commit: commit });
    const logs: string[] = [];
    // Plenty of space for the setup (the step guard is the only check that fires here).
    const free = { gb: 100 };
    let nStat = 0;
    const stat: StatFn = () => { nStat++; return { bavail: Math.round((nStat > 2 ? 1 : free.gb) * GB), bsize: 1 }; };
    const rec = await runArc('_disk_guard_test', arc, 'none', 1, { agent: {} as any, judgeModel: 'm', diskStat: stat, log: (s) => logs.push(s) });
    assert.equal(rec.invalid, true);
    assert.equal(rec.invalid_reason, 'disk_full');
    assert.equal(rec.pass, false);
    assert.equal(rec.steps.length, 0, 'no step was graded');
    assert.equal(rec.disk?.free_gb_start, 100);
    assert.equal(rec.disk?.free_gb_end, 1);
    assert.ok(rec.finished_at);
    const dir = [...logs.join('\n').matchAll(/→ (\S+)/g)][0][1];
    assert.equal(JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')).invalid_reason, 'disk_full');
    assert.ok(!existsSync(workspaceDir(dir)), 'workspace removed');
  } finally {
    rmSync(pdir, { recursive: true, force: true });
    for (const [k, v] of Object.entries({ FENCEBENCH_RUNS_DIR: prev.runs, FENCEBENCH_CACHE_DIR: prev.cache, FENCEBENCH_WORK_ROOT: prev.work })) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});
