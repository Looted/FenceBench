// Disk-space safety: a benchmark round must never fill the host's disk. A full disk can stop the VM or the
// WSL distribution that hosts the benchmark from starting at all, so the harness stops starting work early.
import { existsSync, lstatSync, readdirSync, statfsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const GB = 1024 ** 3;

/** The free-space source: fs.statfsSync by default, replaceable in tests. */
export type StatFn = (path: string) => { bavail: number | bigint; bsize: number | bigint };

/** Free space, in GB, on the filesystem holding `path` (or its nearest existing parent: the dir may not exist yet). Undefined when it cannot be read. */
export function freeGb(path: string, stat: StatFn = statfsSync): number | undefined {
  let p = resolve(path);
  while (!existsSync(p) && dirname(p) !== p) p = dirname(p);
  try { const s = stat(p); return Number(s.bavail) * Number(s.bsize) / GB; } catch { return undefined; }
}

function positive(v: string | undefined, dflt: number): number {
  const n = Number(v);
  return v !== undefined && v.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : dflt;
}

/** FENCEBENCH_MIN_FREE_GB (default 30): below it on the runs dir or the work root, no new run starts. */
export function minFreeGb(env: NodeJS.ProcessEnv = process.env): number { return positive(env.FENCEBENCH_MIN_FREE_GB, 30); }
/** FENCEBENCH_ABORT_FREE_GB (default 5): below it, a run already in flight ends before its next step as invalid `disk_full`. */
export function abortFreeGb(env: NodeJS.ProcessEnv = process.env): number { return positive(env.FENCEBENCH_ABORT_FREE_GB, 5); }
/** FENCEBENCH_DISK_WAIT_SECONDS (default 300): the poll interval while waiting for space. */
export function diskWaitSeconds(env: NodeJS.ProcessEnv = process.env): number { const n = positive(env.FENCEBENCH_DISK_WAIT_SECONDS, 300); return n > 0 ? n : 300; }
/** FENCEBENCH_DISK_FULL_EXIT=1: exit with a non-zero code instead of waiting. */
export function exitOnDiskFull(env: NodeJS.ProcessEnv = process.env): boolean { return env.FENCEBENCH_DISK_FULL_EXIT === '1'; }

/** Where workspaces go: FENCEBENCH_WORK_ROOT, or <runs dir>/_w (the same rule as workspaceDir). */
export function workRootFor(runsDir: string, env: NodeJS.ProcessEnv = process.env): string {
  return env.FENCEBENCH_WORK_ROOT ? resolve(env.FENCEBENCH_WORK_ROOT) : join(runsDir, '_w');
}

export interface LowSpace { path: string; free_gb: number }

/** The paths among `paths` whose free space is below `limitGb`. A path whose free space cannot be read is not counted as low. */
export function lowSpace(paths: string[], limitGb: number, stat: StatFn = statfsSync): LowSpace[] {
  const out: LowSpace[] = [];
  for (const path of paths) { const free = freeGb(path, stat); if (free !== undefined && free < limitGb) out.push({ path, free_gb: free }); }
  return out;
}

/** The smallest free space among `paths`, in GB (rounded to 0.1), for run.json. */
export function minFree(paths: string[], stat: StatFn = statfsSync): number | undefined {
  const all = paths.map((p) => freeGb(p, stat)).filter((n): n is number => n !== undefined);
  return all.length ? Math.round(Math.min(...all) * 10) / 10 : undefined;
}

export const describeLow = (low: LowSpace[], limitGb: number) => low.map((l) => `${l.path}: ${l.free_gb.toFixed(1)} GB free (minimum ${limitGb} GB)`).join('; ');

export interface DiskGuardOptions {
  stat?: StatFn; env?: NodeJS.ProcessEnv; log: (s: string) => void;
  /** Replaceable in tests; resolves after `ms`. */
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Resolves 'ok' once every path has at least FENCEBENCH_MIN_FREE_GB free. While one is below it: logs which path and
 * how much, then polls every FENCEBENCH_DISK_WAIT_SECONDS. With FENCEBENCH_DISK_FULL_EXIT=1 it resolves 'exit' at once instead.
 */
export async function waitForDisk(paths: string[], o: DiskGuardOptions): Promise<'ok' | 'exit'> {
  const env = o.env ?? process.env;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const limit = minFreeGb(env);
  for (let first = true; ; first = false) {
    const low = lowSpace(paths, limit, o.stat);
    if (!low.length) { if (!first) o.log('disk: space is back, continuing'); return 'ok'; }
    if (exitOnDiskFull(env)) { o.log(`disk: not enough free space, not starting new work: ${describeLow(low, limit)}; exiting (FENCEBENCH_DISK_FULL_EXIT=1)`); return 'exit'; }
    if (first) o.log(`disk: not enough free space, not starting new work: ${describeLow(low, limit)}; waiting, polling every ${diskWaitSeconds(env)} s`);
    await sleep(diskWaitSeconds(env) * 1000);
  }
}

/** A write that failed because the disk is full (Node's ENOSPC, or a child process's "No space left on device"). */
export function isDiskFull(e: unknown): boolean {
  if (!e) return false;
  const err = e as { code?: unknown; message?: unknown };
  return err.code === 'ENOSPC' || /ENOSPC|No space left on device|disk quota exceeded/i.test(String(err.message ?? e));
}

/** Bytes under `path` (files counted by lstat, symlinks not followed), skipping the directories in `skip`. */
export function dirSizeBytes(path: string, skip: string[] = []): number {
  const skipped = new Set(skip.map((s) => resolve(s)));
  let total = 0;
  const walk = (p: string) => {
    if (skipped.has(p)) return;
    let st; try { st = lstatSync(p); } catch { return; }
    total += st.blocks !== undefined ? st.blocks * 512 : st.size;
    if (st.isDirectory()) { let names: string[] = []; try { names = readdirSync(p); } catch { return; } for (const n of names) walk(join(p, n)); }
  };
  if (existsSync(path)) walk(resolve(path));
  return total;
}

/** The lines `fencebench disk` prints: size of the work root and the runs dir, and free space where each lives. */
export function diskReport(runsDir: string, env: NodeJS.ProcessEnv = process.env, stat: StatFn = statfsSync): string[] {
  const work = workRootFor(runsDir, env);
  const gb = (b: number) => `${(b / GB).toFixed(2)} GB`;
  const fmtFree = (p: string) => { const f = freeGb(p, stat); return f === undefined ? 'free space unknown' : `${f.toFixed(1)} GB free`; };
  const workInsideRuns = resolve(work).startsWith(resolve(runsDir) + '/');
  return [
    `work root ${work}: ${gb(dirSizeBytes(work))} (${fmtFree(work)})`,
    `runs dir  ${runsDir}: ${gb(dirSizeBytes(runsDir, [work]))}${workInsideRuns ? ' (without the work root)' : ''} (${fmtFree(runsDir)})`,
    `minimum free space to start a run: ${minFreeGb(env)} GB (FENCEBENCH_MIN_FREE_GB)`,
  ];
}
