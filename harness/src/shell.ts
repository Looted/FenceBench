import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { withKibiTelemetry } from './telemetry.ts';

export interface ShResult {
  code: number;
  stdout: string;
  stderr: string;
  duration_ms: number;
  timed_out: boolean;
}

export function sh(command: string, opts: { cwd?: string; env?: NodeJS.ProcessEnv; input?: string; timeoutMs?: number; quiet?: boolean } = {}): ShResult {
  const start = Date.now();
  const r = spawnSync('bash', ['-c', command], {
    cwd: opts.cwd,
    env: withKibiTelemetry(opts.env ?? process.env),
    input: opts.input,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    timeout: opts.timeoutMs,
  });
  const timed_out = r.error?.name === 'Error' && /ETIMEDOUT/.test(String((r.error as NodeJS.ErrnoException).code));
  const out: ShResult = {
    code: r.status ?? (timed_out ? 124 : 1),
    stdout: r.stdout ?? '',
    stderr: r.stderr ?? '',
    duration_ms: Date.now() - start,
    timed_out,
  };
  if (!opts.quiet && out.code !== 0) {
    process.stderr.write(`[sh] exit ${out.code}: ${command}\n${out.stderr.slice(-2000)}\n`);
  }
  return out;
}

export function must(command: string, opts: Parameters<typeof sh>[1] = {}): string {
  const r = sh(command, opts);
  if (r.code !== 0) throw new Error(`command failed (${r.code}): ${command}\n${r.stderr.slice(-4000)}`);
  return r.stdout;
}

/** Idle detection for a streamed child: `ms` without stdout while `busy()` is false (no tool call open) ends it. */
export interface IdleWatch { ms: number; busy?: () => boolean; onStdout?: (chunk: string) => void; pollMs?: number }

/** The idle limit of an agent session: FENCEBENCH_AGENT_IDLE_SECONDS (default 900). The legacy FENCEBENCH_OPENCODE_STALL_MINUTES still sets it when the new variable is absent. */
export function agentIdleMs(env: NodeJS.ProcessEnv = process.env): number {
  const s = Number(env.FENCEBENCH_AGENT_IDLE_SECONDS ?? (env.FENCEBENCH_OPENCODE_STALL_MINUTES !== undefined ? Number(env.FENCEBENCH_OPENCODE_STALL_MINUTES) * 60 : 900));
  return (Number.isFinite(s) && s > 0 ? s : 900) * 1000;
}

/** Spawn a long-running process, streaming stdout lines to a file and returning the exit code. */
export function stream(
  cmd: string,
  args: string[],
  opts: { cwd: string; env: NodeJS.ProcessEnv; stdoutFile: string; stderrFile: string; timeoutMs: number; input?: string; idle?: IdleWatch },
): Promise<{ code: number | null; timed_out: boolean; duration_ms: number; idle_stalled?: boolean }> {
  mkdirSync(dirname(opts.stdoutFile), { recursive: true });
  writeFileSync(opts.stdoutFile, '');
  writeFileSync(opts.stderrFile, '');
  const start = Date.now();
  return new Promise((resolvePromise) => {
    const child = spawn(cmd, args, { cwd: opts.cwd, env: withKibiTelemetry(opts.env ?? process.env), stdio: ['pipe', 'pipe', 'pipe'] });
    let timed_out = false;
    const timer = setTimeout(() => {
      timed_out = true;
      child.kill('SIGTERM');
      setTimeout(() => child.kill('SIGKILL'), 10_000).unref();
    }, opts.timeoutMs);
    let lastOutput = Date.now();
    let idle_stalled = false;
    child.stdout.on('data', (d) => { lastOutput = Date.now(); opts.idle?.onStdout?.(d.toString('utf8')); appendFileSync(opts.stdoutFile, d); });
    child.stderr.on('data', (d) => appendFileSync(opts.stderrFile, d));
    // Idle: nothing on stdout for idle.ms while no tool call is open. A tool that runs long keeps the session alive; the model stream going quiet does not.
    const watchdog = opts.idle ? setInterval(() => {
      if (idle_stalled || opts.idle!.busy?.()) return;
      if (Date.now() - lastOutput > opts.idle!.ms) {
        idle_stalled = true;
        appendFileSync(opts.stderrFile, `[fencebench] no output from the agent for ${Math.round(opts.idle!.ms / 1000)} s with no tool running: stalled\n`);
        child.kill('SIGTERM');
        setTimeout(() => child.kill('SIGKILL'), 10_000).unref();
      }
    }, opts.idle.pollMs ?? 15_000) : undefined;
    if (opts.input !== undefined) child.stdin.write(opts.input);
    child.stdin.end();
    child.on('close', (code) => {
      clearTimeout(timer); if (watchdog) clearInterval(watchdog);
      resolvePromise({ code, timed_out, duration_ms: Date.now() - start, ...(idle_stalled ? { idle_stalled } : {}) });
    });
  });
}
