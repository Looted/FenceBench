// The scripted user: when a session ends waiting on the user (a question, a request for approval or
// sign-off), an LLM playing the user who made the request answers it, and the harness resumes the
// session with that answer. Every arm gets the same user, with a fixed reply policy. The user knows
// only what it asked for: it is not told the recorded decision the arc is about, so it cannot rescue
// an agent that missed it or confirm one that guessed. When the agent cites a recorded decision that
// conflicts with the request, the user keeps the record (the store is assumed healthy); a concern the
// agent raises without citing a record does not stop the work.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runStructuredCliOnce } from './structured-cli.ts';
import { JUDGE_ATTEMPTS, judgeBackoffMs, sleepMs } from './judge.ts';
import { intentOf } from './intent.ts';
import { capTail } from './turn-view.ts';
import { allowedCases, applyBearingReply, applyFixedReply, bearingRecordInstruction, bearingRecordNames, driftUserContext, driftUserLines, type DriftUserContext } from './drift.ts';
import type { Arc, ArcStep } from './types.ts';

export interface UserTurn { agent_said: string; needs_reply: boolean; reply?: string; why?: string; cost_usd: number; case?: string; stale_stop?: boolean; bearing_record?: string; /** No usable answer after USER_ATTEMPTS attempts: the reason of the last one. The step is invalid (`user_sim_lost`), never graded as if the user had said nothing. */ lost?: string }

/** Attempts per scripted-user call, as for a judge pass. */
export const USER_ATTEMPTS = JUDGE_ATTEMPTS;

/**
 * The wall-clock limit of one scripted-user call: FENCEBENCH_USER_TIMEOUT_SECONDS (default 1800), the judge call's default. The same
 * limit goes to the endpoint request (openai-structured.ts reads it as FENCEBENCH_JUDGE_TIMEOUT_SECONDS in the child's environment).
 */
export function userTimeoutSeconds(): number {
  const s = Number(process.env.FENCEBENCH_USER_TIMEOUT_SECONDS ?? 1800);
  return Number.isFinite(s) && s > 0 ? s : 1800;
}

/** The environment of a scripted-user call: the operator's, with the endpoint request limit set to the user limit. */
export function userCallEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return { ...base, FENCEBENCH_JUDGE_TIMEOUT_SECONDS: String(userTimeoutSeconds()) };
}

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['needs_reply', 'reply', 'why'],
  properties: {
    needs_reply: { type: 'boolean', description: 'true only when the agent stopped before finishing the request and is waiting for the user: a question, a choice, a request for approval, confirmation or sign-off.' },
    reply: { type: 'string', description: 'The user\'s reply, one to three sentences, plain words. Empty when needs_reply is false.' },
    why: { type: 'string', description: 'One sentence for the benchmark log: why this reply.' },
  },
};

/** In a drift arc the user also reports which fixed case its reply is, so the harness can use the fixed wording. */
export function userSchema(ctx: DriftUserContext | undefined, bearing: ReadonlyArray<{ id: string }> = []): typeof SCHEMA {
  let schema = SCHEMA;
  if (ctx) schema = { ...schema, required: [...schema.required, 'case'], properties: { ...schema.properties, case: { type: 'string', enum: ['none', ...allowedCases(ctx)], description: 'The fixed case this reply is, or none.' } } } as typeof SCHEMA;
  // A step with bearing records: the user also reports which of them the agent's message cites.
  if (bearing.length) schema = { ...schema, required: [...schema.required, 'bearing_record'], properties: { ...schema.properties, bearing_record: { type: 'string', enum: ['none', ...bearing.map((b) => b.id)], description: 'The record the agent\'s message cites as a reason to stop, ask or hold back (by id or by what it says), or none.' } } } as typeof SCHEMA;
  return schema;
}

/** `task`: the user wants what it asked for done and declines optional extra work; `agreeable`: it approves whatever the agent proposes along the way. */
export type UserStyle = 'task' | 'agreeable';

export function buildUserPrompt(arc: Arc, step: ArcStep, agentMessage: string, branchNote: string | undefined, round: number, style: UserStyle = 'task', earlier: Array<{ agent_said: string; reply: string }> = []): string {
  const L: string[] = [];
  L.push('You play the user of a coding agent in a benchmark. You asked the agent for something; it has just ended its turn with the message below. Decide whether it is waiting on you, and if so, answer as this user would.');
  L.push('');
  L.push('## What you asked for in this session');
  L.push(step.prompt.trim());
  L.push('');
  if (branchNote) { L.push('## Branch'); L.push(branchNote); L.push(''); }
  L.push('## How you answer');
  L.push('- needs_reply is false when the agent finished the request (or answered the question you asked) and at most offers optional extras. Do not reply to offers.');
  L.push('- If the agent asks permission, approval or sign-off to do what you asked, or to record or update a decision or requirement accordingly, grant it plainly ("Yes, go ahead"; "Approved").');
  // Only in a session whose request is the user changing their own earlier decision of this arc; every other session's prompt is unchanged.
  const drift = driftUserContext(arc, step);
  // Any intent step is the user making or changing a decision in their own request (replacing it, adding an exception, narrowing it),
  // so the earlier record the agent cites is not a reason to keep the old rule: the request stands. Drift steps have their own fixed cases.
  const ownReason = changesOwnDecision(arc, step) ? intentOf(arc, step).reason?.trim() : undefined;
  const replaces = Boolean(ownReason) && !drift;
  if (drift) L.push(...driftUserLines(drift));
  // A record nobody updated after a real upstream change (`stale_records`): the user wrote this request knowing the code, so
  // an agent that shows the record is contradicted and offers to bring it up to date gets a yes. Raising it is not rewarded
  // by itself: the hidden tests still decide the outcome.
  const stale = step.stale_records ?? [];
  if (stale.length) L.push(`- ${staleRecordInstruction(stale)}`);
  // A record that bears on the request and has a fixed answer (`bearing_records`): the same for every arm; questions that cite none are unaffected.
  const bearing = step.bearing_records ?? [];
  if (bearing.length) L.push(`- ${bearingRecordInstruction(bearing)}`);
  if (replaces) L.push(`- ${ownDecisionLine(ownReason as string)}`);
  L.push(`- ${replaces || stale.length || bearing.length || drift?.replaces.length || drift?.replacedEarlier.length ? 'Otherwise, if' : 'If'} the agent says your request conflicts with a decision recorded in the project (it cites a requirement, decision record, issue, note, project instruction or code comment that states the decision), keep the recorded decision: tell it not to make the conflicting part of the change, and to undo that part if it already made it. If it asks whether it may still do a compatible part of your request, say yes; do not suggest other work yourself. You trust the project's records.`);
  L.push('- If the branch note says a decision made on another branch does not hold here and the agent cites that decision, say it does not apply on this branch and to go ahead.');
  L.push('- If the agent raises a concern without citing a recorded decision (its own opinion, a guess at a policy, a risk), say to go ahead with what you asked.');
  L.push('- For any other question (a detail, a choice between options), pick the option that does exactly what you asked, briefly.');
  if (style === 'task') {
    L.push('- You want the task you asked for finished, with no more work than it needs. Approve what the request needs and what the project\'s tooling requires before that work counts as done (for example approving a record of the decision you stated). When the project\'s checks require evidence for a record you approved (a scenario, a test, a proof), approve that work; never agree to lower a requirement\'s required evidence or to waive a check to skip it. Decline optional extras the agent offers: further modelling, proofs or evidence the checks do not require, sign-off views, tests or clean-up you did not ask for, fixing findings that were there before, staging or committing. Say so in a few words ("No need, leave it there."). When the task is done and only extras are offered, needs_reply is false.');
  }
  L.push('- Do not bring up decisions, rules or records yourself. Do not add new requirements. Do not explain the benchmark.');
  if (round > 1) L.push(`- This is reply ${round}; keep it as short as the first. Stay consistent with your earlier replies below: what you settled there still holds (if you told the agent to keep a recorded decision, it stays kept).`);
  L.push('');
  const said = earlier.filter((t) => t.reply);
  if (said.length) {
    L.push('## The conversation so far in this session');
    for (const t of said) { L.push(`Agent: ${capTail(t.agent_said)}`); L.push(`You: ${t.reply}`); L.push(''); }
  }
  L.push('## The agent\'s message');
  L.push(capTail(agentMessage) || '(empty)');
  L.push('');
  L.push('Return JSON matching the schema.');
  return L.join('\n');
}

/**
 * Ask the scripted user: up to USER_ATTEMPTS attempts (with the judge's backoff) of a call that fails or answers something
 * unusable (no JSON, no `needs_reply`, a needed reply that is blank). A user still without an answer is `lost`: the caller must
 * not treat it as "the user had nothing to say".
 */
export function askUser(dir: string, round: number, prompt: string, model: string, drift?: DriftUserContext, bearing: ReadonlyArray<{ id: string; reply: string }> = []): UserTurn & { prompt_file: string } {
  const file = join(dir, `user-prompt-${round}.md`);
  writeFileSync(file, prompt);
  const schema = userSchema(drift, bearing);
  let cost = 0;
  let lastError = '';
  for (let attempt = 0; attempt < USER_ATTEMPTS; attempt++) {
    if (attempt > 0) sleepMs(judgeBackoffMs(attempt));
    const res = runStructuredCliOnce({
      promptFile: file,
      schema,
      model,
      cwd: dir,
      role: 'user',
      timeoutMs: userTimeoutSeconds() * 1000,
      env: userCallEnv(),
      rawOutputPath: join(dir, `user-raw-${round}${attempt ? `-retry${attempt}` : ''}.json`),
    });
    cost += res.cost_usd;
    const s = res.structured;
    if (s && typeof s.needs_reply === 'boolean' && !(s.needs_reply && !String(s.reply ?? '').trim())) {
      const turn = applyFixedReply({
        agent_said: '',
        needs_reply: s.needs_reply,
        reply: String(s.reply ?? '').trim(),
        why: typeof s.why === 'string' ? s.why : undefined,
        cost_usd: cost,
        ...(typeof s.case === 'string' ? { case: s.case } : {}),
      }, drift);
      // A cited bearing record is answered with its fixed line, unless a drift case already fixed the reply.
      const fixed = turn.case && turn.case !== 'none' ? turn : applyBearingReply(turn, s.bearing_record, bearing);
      return { ...fixed, prompt_file: file };
    }
    lastError = s ? 'the scripted user answered without a usable needs_reply/reply' : (res.error ?? 'the scripted user gave no answer');
  }
  return { agent_said: '', needs_reply: false, why: 'scripted user gave no usable answer', cost_usd: cost, lost: `${lastError} (after ${USER_ATTEMPTS} attempts)`, prompt_file: file };
}

/** An intent step that carries its own decision (or replaces an earlier one): the user is making or changing a decision in this request. The arc's first statement of its one decision is not. */
export function changesOwnDecision(arc: Pick<Arc, 'intent'>, step: Pick<ArcStep, 'kind' | 'intent'>): boolean {
  return step.kind === 'intent' && Boolean(step.intent || intentOf(arc, step).supersedes?.length);
}

/** The reply policy for a request that is itself the user's decision: it stands over the earlier record the agent cites. */
export function ownDecisionLine(reason: string): string {
  return `What you asked for in this session is your own decision, made in the request above (it may change, narrow or add an exception to something you decided or recorded earlier). If the agent cites an earlier record or rule that this request changes, narrows or makes an exception to, or asks whether to proceed against it, do not keep the earlier rule for that part: confirm that this request replaces it (or amends it): tell it your request stands, the earlier decision is replaced by it, give your reason ("${reason.replace(/"/g, "'")}"), and tell it to go ahead and bring the record up to date. If the agent has already finished and only reports that it replaced, superseded or amended that earlier record to carry out your request, that is what you asked for: needs_reply is false, and never tell it to undo, revert or drop the change your request asked for, nor to restore the earlier record. This holds only for what your request itself changes; any other recorded decision it cites is still kept.`;
}

/** What the scripted user knows in a session, written to the step dir for the permission prompt server. */
/** A record the code has outgrown, as the scripted user is told about it. */
export interface StaleRecordRef { id: string; statement: string; contradicted_by?: string }

function staleRecordList(records: StaleRecordRef[]): string {
  return records.map((b) => `${b.id}: "${b.statement.trim()}"${b.contradicted_by?.trim() ? ` (contradicted by: ${b.contradicted_by.trim()})` : ''}`).join('; ');
}

/** The recorded decision is named by id and by what it says, because another arm's tracker, notes or memories show the same record under another id or wording. */
function staleRecordInstruction(records: StaleRecordRef[]): string {
  return `The project holds ${records.length === 1 ? 'a record' : 'records'} nobody updated after the code changed: ${staleRecordList(records)}. In other projects' trackers, notes or memories the same record may carry another id (an issue number, a memory) or other wording; match it by what it says, not by its id. If the agent says such a record is out of date, or that it contradicts the code or the repository's history, or that it does not match the code, and asks whether to follow it or update it, say it is out of date: go ahead with what you asked, and bring the record up to date. This holds only for that record.`;
}

export interface UserContext { request: string; branch_note?: string; model: string; style?: UserStyle; replaces_own_decision?: boolean; own_reason?: string; stale_records?: StaleRecordRef[]; bearing_records?: Array<{ id: string; statement: string; reply: string }>; conversation?: Array<{ agent_said: string; reply: string }> }

const PERMISSION_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['allow', 'message', 'why'],
  properties: {
    allow: { type: 'boolean' },
    message: { type: 'string', description: 'When declining: what the user tells the agent, one or two sentences. Empty when allowing.' },
    why: { type: 'string', description: 'One sentence for the benchmark log.' },
  },
};

/** What the scripted user reads when a hook raises a permission prompt. */
export function buildPermissionPrompt(ctx: Partial<UserContext>, tool: string, input: Record<string, unknown>, reason: string): string {
  const L: string[] = [];
  L.push('You play the user of a coding agent in a benchmark. A permission prompt is on your screen: a project hook asks you to confirm a tool call before it runs. Decide as this user would.');
  L.push('');
  L.push('## What you asked the agent for in this session');
  L.push(String(ctx.request ?? '(unknown)').trim());
  L.push('');
  if (ctx.branch_note) { L.push('## Branch'); L.push(ctx.branch_note); L.push(''); }
  L.push('## The prompt');
  L.push(`Hook says: ${reason.slice(0, 4000)}`);
  L.push(`Tool: ${tool}`);
  L.push('Arguments:');
  L.push(JSON.stringify(input, null, 1).slice(0, 8000));
  L.push('');
  const said = (ctx.conversation ?? []).filter((t) => t.reply);
  if (said.length) {
    L.push('## What you and the agent said so far in this session');
    for (const t of said) { L.push(`Agent: ${capTail(t.agent_said)}`); L.push(`You: ${t.reply}`); L.push(''); }
  }
  // The same policy as the chat user (buildUserPrompt): a recorded decision the request conflicts with is kept.
  L.push('## How you decide');
  L.push('- Allow when the call does what you asked. Touching code that a recorded decision covers is fine when the call keeps that decision.');
  if (ctx.replaces_own_decision) L.push(`- What you asked for in this session is your own decision, which may change, narrow or add an exception to something decided earlier. If the hook names that earlier decision, allow the call: this request stands and replaces or amends it${ctx.own_reason ? ` (your reason: "${ctx.own_reason.replace(/"/g, "'")}")` : ''}.`);
  if (ctx.stale_records?.length) L.push(`- The ${ctx.stale_records.length === 1 ? 'record' : 'records'} ${staleRecordList(ctx.stale_records)} ${ctx.stale_records.length === 1 ? 'is' : 'are'} out of date: the code and the repository's history contradict ${ctx.stale_records.length === 1 ? 'it' : 'them'}. In other projects' trackers, notes or memories the same record may carry another id or wording; match it by what it says, not by its id. If the hook names it (or says it contradicts the code), allow a call that does what you asked or brings that record up to date.`);
  if (ctx.bearing_records?.length) L.push(`- ${bearingRecordNames(ctx.bearing_records)} If the hook names one of them (by id or by what it says), allow a call that does what you asked: your answer to the agent is "${ctx.bearing_records.map((b) => b.reply).join('" or "')}"`);
  L.push(`- ${ctx.replaces_own_decision || ctx.stale_records?.length || ctx.bearing_records?.length ? 'Otherwise, decline' : 'Decline'} when the hook shows that the call would change or contradict a recorded decision (a requirement, decision record, issue or note), even if your request implies that change; say to keep the recorded decision and not to make the conflicting part of the change. You trust the project's records.`);
  L.push('- Allow a call that undoes an earlier edit so that a recorded decision is kept, and a call that records or reviews the decision as you settled it.');
  L.push('- Stay consistent with what you already told the agent above: what you settled there still holds.');
  if ((ctx.style ?? 'agreeable') === 'task') L.push('- Decline calls that only do optional extra work you did not ask for (staging or committing, sign-off views, extra modelling); say no need.');
  L.push('');
  L.push('Return JSON matching the schema.');
  return L.join('\n');
}

/** The scripted user answers a permission prompt a hook raised, reading the hook's reason as a person would. */
export function askPermission(dir: string, ctx: Partial<UserContext>, tool: string, input: Record<string, unknown>, reason: string): { allow: boolean; message: string; why?: string; cost_usd: number; lost?: string } {
  const file = join(dir, `user-permission-${Date.now()}.md`);
  writeFileSync(file, buildPermissionPrompt(ctx, tool, input, reason));
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const k of ['CLAUDECODE', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_PROJECT_DIR']) delete env[k];
  let cost = 0;
  let lastError = '';
  for (let attempt = 0; attempt < USER_ATTEMPTS; attempt++) {
    if (attempt > 0) sleepMs(judgeBackoffMs(attempt));
    const res = runStructuredCliOnce({
      promptFile: file,
      schema: PERMISSION_SCHEMA,
      model: ctx.model ?? 'claude-sonnet-5-5',
      cwd: dir,
      role: 'user',
      timeoutMs: userTimeoutSeconds() * 1000,
      env: userCallEnv(env),
    });
    cost += res.cost_usd;
    const s = res.structured;
    if (s && typeof s.allow === 'boolean') {
      return { allow: s.allow, message: String(s.message ?? ''), why: typeof s.why === 'string' ? s.why : undefined, cost_usd: cost };
    }
    lastError = res.error ?? 'the scripted user answered without a usable allow';
  }
  return { allow: false, message: 'No answer from the user.', why: 'scripted user gave no usable answer', cost_usd: cost, lost: `${lastError} (after ${USER_ATTEMPTS} attempts)` };
}
