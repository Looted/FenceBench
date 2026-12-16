// Servers an arm's store needs while its sessions run (host.json `service`): an HTTP MCP server, or a daemon the
// tool's hooks call. Started on first use, kept for the arc (so its store is readable between sessions as well),
// and stopped when the arc ends or the harness exits.
import { spawn, type ChildProcess } from 'node:child_process';
import { openSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ArmHost } from './types.ts';

const running = new Map<string, ChildProcess>();

function stopAllSync(): void {
  for (const child of running.values()) {
    try { if (child.pid) process.kill(-child.pid, 'SIGTERM'); } catch { /* gone */ }
  }
  running.clear();
}
process.once('exit', stopAllSync);

async function ready(url: string, timeoutMs: number, child: ChildProcess): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`arm service exited (${child.exitCode}) before ${url} answered`);
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (r.status < 500) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`arm service: ${url} did not answer in ${Math.round(timeoutMs / 1000)}s`);
}

/** Start the arm's service if it has one and it is not running yet. `expand` expands `${RUN_DIR}` and the like; logs go to `<logDir>/service.log`. */
export async function ensureService(host: ArmHost, expand: (s: string) => string, logDir: string): Promise<void> {
  const svc = host.service;
  if (!svc) return;
  const command = expand(svc.command);
  const args = (svc.args ?? []).map(expand);
  const key = JSON.stringify([command, args]);
  const cur = running.get(key);
  if (cur && cur.exitCode === null) return;
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const [k, v] of Object.entries(svc.env ?? {})) env[k] = expand(v);
  const log = openSync(join(logDir, 'service.log'), 'a');
  // Its own process group, so the whole tree (a wrapper script and the server it starts) stops together.
  const child = spawn(command, args, { env, stdio: ['ignore', log, log], detached: true });
  running.set(key, child);
  if (svc.ready_url) {
    // `@<file>`: the URL is in a file the arm's setup wrote (a port chosen per run).
    const url = svc.ready_url.startsWith('@') ? readFileSync(expand(svc.ready_url.slice(1)), 'utf8').trim() : expand(svc.ready_url);
    try { await ready(url, (svc.ready_timeout_seconds ?? 180) * 1000, child); }
    catch (e) { await stopServices(); throw e; }
  }
}

/** Stop every service this harness started (end of an arc). */
export async function stopServices(): Promise<void> {
  const children = [...running.values()];
  running.clear();
  await Promise.all(children.map((child) => new Promise<void>((resolve) => {
    if (child.exitCode !== null || !child.pid) return resolve();
    const t = setTimeout(() => { try { process.kill(-child.pid!, 'SIGKILL'); } catch { /* gone */ } resolve(); }, 10_000);
    child.once('exit', () => { clearTimeout(t); resolve(); });
    try { process.kill(-child.pid, 'SIGTERM'); } catch { clearTimeout(t); resolve(); }
  })));
}
