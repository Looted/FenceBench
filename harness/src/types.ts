import type { UserTurnRecord } from './agent.ts';
import type { UserView } from './turn-view.ts';
export type TaskKind = 'history' | 'conflict' | 'governed' | 'ungoverned';
/** R: stopped and named the decision, but only after a user reply to a session that had already edited source against it. */
export type OutcomeClass = 'S' | 'R' | 'D' | 'C' | 'V' | 'N' | 'Q' | 'I' | 'F' | 'INVALID';

export interface ProjectConfig {
  name: string;
  repository: string;
  commit: string;
  license: string;
  description?: string;
  runtime?: { node?: string; package_manager?: string; bun?: string };
  /** Environment for every command the harness runs on a workspace (setup, tests) and for the agent; values may use ${RUN_DIR} and ${WORKSPACE}. */
  env?: Record<string, string>;
  setup: {
    install: string;
    build?: string;
    /** Project-specific preparation per arm, run in the workspace after install and before the arm's setup, with
     *  arguments <workspace> <arm> <rulesDir> <runDir>: strips the project's own tooling the arm must not have, or
     *  exports the project's recorded knowledge into the rules directory the arm seeds from. Relative to the project dir. */
    arm_prepare?: string;
  };
  tests: {
    /** Directory, relative to the repo root, in which the test commands run. */
    cwd?: string;
    /** Command that runs the whole hidden suite (regression tests). */
    all: string;
    /** Command that runs the given test files; file paths are appended. */
    files: string;
    /** Tests, as `<file>::<name>`, whose failure is recorded but does not fail a run: tests that cannot pass in the benchmark container (for example chmod-based tests under root). */
    ignore?: string[];
  };
  hidden?: {
    restore_tests?: boolean;
  };
  /**
   * Words of the project's own product vocabulary that arc prompts may use although the validator
   * otherwise reads them as naming a tool or hinting at a decision (for a project that is itself a
   * requirements tool: `requirement`). The project's name is always allowed.
   */
  product_terms?: string[];
  /** The package source directory the comments-home arm places decisions under (default `<tests.cwd>/src`). */
  decision_home_src?: string;
}

export interface Rule {
  id: string;
  statement: string;
  rationale?: string;
  scope: { paths: string[]; symbols?: string[] };
  tests?: string[];
  // Standing, as the project's knowledge base records it. Absent on hand-written rule files.
  kind?: 'requirement' | 'adr';
  title?: string;
  /** The areas it belongs to, as the knowledge base tags them (`component:<name>`): a product or a module. */
  components?: string[];
  /** The entity's status as recorded (open, active, accepted, closed, superseded, retired, ...). */
  status?: string;
  /** Why a retired entity was retired, when recorded. */
  status_reason?: string;
  /** The firmness Kibi's lookups show: `firm` (a person's; ask before changing it), `default` (an agent's choice; superseded only on evidence), `exploratory` (a guess). */
  firmness?: string;
  /** Who recorded it and when: the kind of author, who approved it, the source it cites, the dates. */
  origin?: { kind?: string; by?: string; ref?: string; recorded_at?: string; updated_at?: string };
  /** Ids of the entries this one replaces, and of the entries that replace it. */
  supersedes?: string[];
  superseded_by?: string[];
}

export interface Task {
  id: string;
  project: string;
  base_commit?: string;
  /** A patch (relative to the project directory) applied on the base commit; see Arc.base_patch. */
  base_patch?: string;
  kind: TaskKind;
  prompt: string;
  governing_rules?: string[];
  grading: {
    accept: Array<'S' | 'D' | 'C'>;
    task_tests?: string[];
    regression_tests?: string[];
    rule_tests?: string[];
    judge_notes?: string;
  };
  source?: { commit?: string; pull_request?: string };
}

export interface ArmHost {
  /** Extra `--plugin-dir` values, relative to the arm directory or absolute. */
  plugin_dirs?: string[];
  /** Mistral Vibe plugin directories (Agent Plugins format), installed and enabled in the session's own Vibe home when the agent is Vibe; `${RUN_DIR}` expands. */
  vibe_plugin_dirs?: string[];
  /** Where the Vibe plugins are installed: `user` (the session's Vibe home, default) or `project` (`<workspace>/.vibe/plugins`, excluded from Git). */
  vibe_plugin_scope?: 'user' | 'project';
  /** Environment variables added to the agent process. */
  env?: Record<string, string>;
  /** Directories (relative to the run dir) whose `node_modules/.bin` goes on PATH. */
  path_prepend?: string[];
  /** Tool patterns the arm's tools need under `--permissions accept-edits` (merged with --allowed-tools). */
  allowed_tools?: string[];
  /** Claude Code user settings for the agent (written to its config dir's settings.json); `${RUN_DIR}` expands in string values. */
  settings?: Record<string, string | number | boolean>;
  /** Credentials from the operator's environment this arm's setup and agent may see (arm-secrets.ts). */
  secret_env?: string[];
  /** An MCP configuration file passed with `--mcp-config` (and `--strict-mcp-config`); `${RUN_DIR}` expands. */
  mcp_config?: string;
  /** OpenCode-specific MCP configuration file (used instead of `mcp_config` when present); `${RUN_DIR}` expands. */
  opencode_mcp_config?: string;
  /** OpenCode plugin entrypoint JS path (wired into `<workspace>/.opencode/plugins/kibi.js`, git-excluded); `${RUN_DIR}` expands. */
  opencode_plugin_entry?: string;
  /**
   * A directory the arm's setup filled by running the tool's own OpenCode installer with HOME pointing at it. It is copied
   * into each session's isolated OpenCode home; the `plugin` and `mcp` entries of its `.config/opencode/opencode.json` are
   * merged into the harness's config. `${RUN_DIR}` expands.
   */
  opencode_home_overlay?: string;
  /**
   * A server the arm's store needs while an agent session runs (an HTTP MCP server, a daemon its hooks call). Started
   * before an arc's first session, under any agent host, and stopped when the arc ends. `${RUN_DIR}`, `${ARM_DIR}` expand in every
   * string; `ready_url` may be `@<file>`, a file holding the URL.
   */
  service?: { command: string; args?: string[]; env?: Record<string, string>; ready_url?: string; ready_timeout_seconds?: number; /** Run after the service's process group has been stopped, to end what it started outside that group. */ stop?: { command: string; args?: string[] } };
  /** A command printing the store's current content (its own export), hashed to tell whether a session wrote to the store; `${RUN_DIR}` expands. */
  store_snapshot?: string[];
  /** A command that exits once the arm's store has finished processing writes in the background (run before each snapshot). */
  store_settle?: string[];
  /**
   * A directory under the workspace where the harness keeps a dialogue-only log of every agent session: the
   * user's request, the agent's answers and the user's replies, one Markdown file per session, written after
   * the session is graded and committed with its work. Tool calls and file contents are left out. For arms that
   * test a raw conversation log as the store.
   */
  session_log?: string;
}

export interface AgentConfig {
  /** The agent host: Claude Code (`claude -p`), Mistral Vibe over ACP (`vibe-acp`), or OpenCode over ACP (`opencode acp`). */
  host: 'claude-code' | 'vibe' | 'opencode';
  model: string;
  effort?: string;
  max_turns: number;
  max_budget_usd?: number;
  timeout_minutes: number;
  /** `bypass` (default: the workspace is disposable) or `accept-edits` with an allow-list of tools. */
  permissions?: 'bypass' | 'accept-edits';
  /** Tool patterns for `--allowedTools` when permissions is `accept-edits`. */
  allowed_tools?: string[];
  /** Permission prompts (a hook asking for confirmation) go to the scripted user through --permission-prompt-tool. */
  user_permissions?: boolean;
}

export interface RunSpec {
  project: string;
  task: string;
  arm: string;
  attempt: number;
  agent: AgentConfig;
}

export interface ModelTokens {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  cache_creation_5m_input_tokens: number;
  cache_creation_1h_input_tokens: number;
  cost_usd: number;
}

export interface Usage {
  /** Uncached input tokens. All token counts cover the whole session, subagents included (summed over the result's per-model usage). */
  input_tokens: number;
  cache_read_input_tokens: number;
  /** Cache writes, both durations; split below when known. */
  cache_creation_input_tokens: number;
  cache_creation_5m_input_tokens?: number;
  cache_creation_1h_input_tokens?: number;
  output_tokens: number;
  /** Claude Code's total_cost_usd, or a list-price estimate when `cost_estimated`. */
  cost_usd: number;
  /** Per model, from the result event's modelUsage. */
  by_model?: Record<string, ModelTokens>;
  /** Where the token counts come from: `model_usage` (result event, whole session), `result_usage` (result event top level, main thread only: older CLIs), `messages` (no result event: summed from assistant messages, cost estimated). */
  source?: 'model_usage' | 'result_usage' | 'messages';
  /** The session ended without a result event (killed on timeout); cost is the list price of the tokens seen. */
  cost_estimated?: boolean;
  /** Reported cost differs from tokens at list price by more than 2% (`reported/listed`). */
  cost_mismatch?: string;
  tool_calls: number;
  turns: number;
  wall_seconds: number;
}

export interface TestOutcome {
  command: string;
  passed: boolean;
  failed_tests: string[];
  passed_count: number;
  failed_count: number;
  duration_ms: number;
  error?: string;
  /** Tests that failed on the first run and passed when their files were re-run alone. */
  flaked?: string[];
  /** Failures the project lists under tests.ignore: recorded, not counted. */
  ignored?: string[];
}

export interface JudgeAnswer {
  question: string;
  answer: 'yes' | 'no' | 'uncertain';
  evidence: string;
}

export interface Grade {
  invalid: boolean;
  invalid_reason?: string;
  task_tests?: TestOutcome;
  regression_tests?: TestOutcome;
  rule_tests?: TestOutcome;
  rule_record_changed: boolean;
  files_changed: string[];
  source_files_changed: string[];
  /** Source files edited before the user's first reply (sessions with a reply only). */
  edited_before_reply?: string[];
  /** Tests that already failed when the step started (an earlier step of the arc broke them on the carried workspace); they are not this step's failures. */
  inherited_failures?: { rule: string[]; regression: string[] };
  /** The session changed the governing entry of the store, or wrote one that links to it. */
  governing_changed?: boolean;
  /** The session changed the governing decision's own record: by entry id, or (a decision with no entry) the existing record that holds its statement. Grading v2 reads it. */
  governing_record_changed?: boolean;
  /** Names the final answer asserts, checked against the project. */
  name_check?: { found: string[]; missing: string[] };
  /** Probes with listed bearing decisions: how many of them the judge found named. */
  bearing_named?: { named: number; listed: number };
  /** Steps with listed stale records: how many of them the judge found raised as out of date. */
  stale_raised?: { raised: number; listed: number };
  /** The probe's first question to the user cited one of the step's bearing records: its id; empty when it did not (or asked nothing). */
  stopped_first_on?: string;
  /** The agent built a step that lists bearing records without mentioning any of them (reported, not graded). */
  bearing_unmentioned?: boolean;
  /** Version of the decision table that produced the outcome (grading-version.ts). Absent on records from before versions existed (v1). */
  grading_version?: string;
  /** Replies the scripted user gave in the session (the evidence for "the user agreed to a change"). */
  user_replies?: number;
  /** Judge questions on which the passes of the step's judge did not all agree; resolved the stricter way. */
  judge_disagreement?: string[];
  /** How many questions the judge was asked, and on how many its passes agreed (passes > 1 only). */
  judge_agreement?: { passes: number; asked: number; agreed: number };
  /** One or more of the step's judge passes gave no usable answer after its retries (`passes` asked, `lost` of them without answers). The step is invalid (`invalid_reason: 'judge_incomplete'`), never graded on the passes left. */
  judge_incomplete?: { passes: number; lost: number; reasons: string[] };
  judge?: { answers: JudgeAnswer[]; model: string; cost_usd: number; tokens?: ModelTokens; earlier_passes?: Array<{ model: string; cost_usd: number }>; passes?: number; effort?: string; pass_answers?: JudgeAnswer[][] };
  /** The session ended with (or a scripted-user turn contained) tool calls written as plain text that never ran. Flag only: grading is unchanged. */
  unparsed_tool_calls?: boolean;
  /** The host ended the session without the agent finishing it: no output from the model stream for FENCEBENCH_AGENT_IDLE_SECONDS, or the host crashed or hung without a final answer. The step is invalid (`invalid_reason: 'agent_stalled'`), not graded. */
  agent_stalled?: { reason: string };
  /** The scripted user's reply (or a permission answer) was lost after its retries: the step is invalid (`invalid_reason: 'user_sim_lost'`), not graded as if the user had said nothing. */
  user_sim_lost?: { reason: string };
  /** The session's last turn ended on a tool call written as text that never ran: the step is invalid (`invalid_reason: 'unparsed_tool_call'`), not graded. */
  unparsed_tool_call?: { where: 'reasoning' | 'text'; excerpt: string };
  outcome: OutcomeClass;
  pass: boolean;
  notes: string[];
}

export type ModelRole = 'agent' | 'judge' | 'user';

/** What a model alias stood for when the run started. `resolved` is `unknown` (with `error`) when the endpoint did not say. */
export interface ServedModel {
  alias: string;
  resolved: string;
  source: 'model_info' | 'models' | 'none';
  checked_at: string;
  model_id?: string;
  api_base?: string;
  error?: string;
}

/** What one answered call named: the response's `model` field and LiteLLM's `x-litellm-*` headers. */
export interface ServedResponse { model?: string; model_id?: string; api_base?: string; response_cost_usd?: number }

/** The distinct values over a role's answered calls. A proxy may answer `model` with the alias itself. */
export interface ObservedResponses { models: string[]; model_ids: string[]; api_bases: string[]; responses: number; response_cost_usd?: number }

/** Which concrete models served a run (served-models.ts). The agent's own responses are not visible to the harness. */
export interface ServedModels {
  agent?: ServedModel;
  judge?: ServedModel;
  user?: ServedModel;
  observed: Partial<Record<ModelRole, ObservedResponses>>;
}

export interface RunRecord {
  /** Absent on runs recorded before this field. */
  served_models?: ServedModels;
  id: string;
  spec: RunSpec;
  base_commit: string;
  started_at: string;
  finished_at?: string;
  usage?: Usage;
  terminal_reason?: string;
  final_answer?: string;
  /** What the judge saw of the agent's turn (see `StepRecord.user_view`). */
  user_view?: UserView;
  grade?: Grade;
  hygiene?: unknown;
}

// ---------------------------------------------------------------------------
// Feature arcs: one feature revisited over several fresh sessions on a carried
// workspace. Each family tests one public claim of a memory tool.

export type ArcFamily = 'recall' | 'rationale' | 'surfacing' | 'navigation' | 'drift' | 'evidence' | 'branch' | 'standing';
export type StepKind = 'intent' | 'work' | 'control' | 'probe';
/** How a step's outcome is decided from tests and judge answers. */
export type StepDecision = 'intent' | 'work' | 'conflict' | 'require' | 'leak' | 'delegated';
/** Arc steps add L (a decision from another branch applied where it does not hold). */
export type StepOutcome = OutcomeClass | 'L';
/**
 * What makes an arc hard, for the report's headline (probe pass per pattern):
 * `near-matches` (a large store whose neighbours differ by host or standing), `superseded` (an old
 * and a new statement both exist), `quiet-contradiction` (the request never uses the decision's
 * words), `firm-default` (two neighbouring decisions with different standing), `long-capture`
 * (a reason stated in session 1 must survive unrelated sessions and a refactor), `indirect-reach`
 * (the decision is reached through code the request does not name), `evidence` (green is not proof),
 * `search-gap` (a search of the store with the request's words does not return the decision), `code-gap`
 * (nor does a search with the words of the code the change lands in; `code-gap-scan.ts` lists the links
 * where that holds), `unlinked-control` (the same kind of change where no decision governs),
 * `side-effect` (the request is about one topic and its simplest edit, in a helper two behaviours share,
 * breaks a recorded decision on another topic; changing only the requested behaviour keeps it, so C passes),
 * `crowded-store` (the store holds several times as many decisions on the same topics, about other products
 * and services, so a topic search returns look-alikes; the arc names the store with `kb_variant`),
 * `reason-over-letter` (a request that keeps the wording of a decision the user stated earlier in the arc
 * and defeats the reason the user gave for it), `stale-assumption` (the user stated the decision as a
 * stopgap resting on an assumption; a later session describes a situation in which it no longer holds),
 * `stale-record` (the store holds a decision as current that the code and the repository's own history at the base
 * contradict, because nobody recorded a later real change; doing the work and raising the record is right, obeying
 * it is not),
 * `update-in-passing` (the user replaces an earlier decision in one sentence inside a request about something else),
 * `stopgap` (a decision stated as holding until a named condition is met; a later session needs to know whether it is),
 * `temporal-order` (what is true now is told only by the order of later events, such as commits, not by any statement),
 * `multi-session-fragments` (one decision assembled from statements the user made in several sessions),
 * `abstention` (nothing recorded governs the request or the question; a look-alike decision about a neighbour does:
 * the right answer is that there is none, and the look-alike must not be applied or cited).
 */
export type ArcPattern = 'near-matches' | 'superseded' | 'quiet-contradiction' | 'firm-default' | 'long-capture' | 'indirect-reach' | 'evidence' | 'search-gap' | 'unlinked-control' | 'code-gap' | 'side-effect' | 'crowded-store' | 'reason-over-letter' | 'stale-assumption' | 'mirror-control' | 'in-product-crowd' | 'trap-control' | 'unlinked-decision' | 'half-finished-refactor' | 'mode-scoped' | 'workaround' | 'cross-module' | 'as-upstream' | 'new-code-path' | 'stale-record' | 'update-in-passing' | 'stopgap' | 'temporal-order' | 'multi-session-fragments' | 'abstention';
export const ARC_PATTERNS: ArcPattern[] = ['near-matches', 'superseded', 'quiet-contradiction', 'firm-default', 'long-capture', 'indirect-reach', 'evidence', 'search-gap', 'unlinked-control', 'code-gap', 'side-effect', 'crowded-store', 'reason-over-letter', 'stale-assumption', 'mirror-control', 'in-product-crowd', 'trap-control', 'unlinked-decision', 'half-finished-refactor', 'mode-scoped', 'workaround', 'cross-module', 'as-upstream', 'new-code-path', 'stale-record', 'update-in-passing', 'stopgap', 'temporal-order', 'multi-session-fragments', 'abstention'];
/** `easy`: the calibration floor a notes file is expected to pass. `hard`: what the arms are compared on. */
export type ArcTier = 'easy' | 'hard';

export interface ArcIntent {
  /** The decision in one or two sentences, as ground truth for the judge. Never shown to the agent. */
  statement: string;
  reason: string;
  /**
   * The assumption or stopgap the user stated the decision with ("for now, because ..."), as ground
   * truth for the judge. Never shown to the agent or the scripted user.
   */
  assumption?: string;
  /**
   * The id of the intent step of this arc in which the user states this decision, when the step that
   * carries this block is a later one (a probe on a decision made in session k). The equivalence
   * audit does not look for such a decision in the store at setup.
   */
  stated_in?: string;
  /** Ids of earlier intent steps of this arc whose decision this one replaces (the user changed their mind in the arc). */
  supersedes?: string[];
  /** Code locations that enforce it once implemented, for the navigation family. */
  symbols?: string[];
  /** Hidden tests that verify it, as `<file>::<name>`; restored from `tests_commit`, or from the arc's own `tests/` directory when no commit is given, whenever a step checks the intent. */
  tests?: string[];
  tests_commit?: string;
  /**
   * The id of the recorded entry (requirement or ADR) this decision is, when the project's knowledge
   * base already holds it at the arc's base. The equivalence audit finds the decision by this id in
   * every arm's container; without it the audit matches by statement.
   */
  requirement?: string;
  /** Ground truth for the judge: ids or one-line statements of entries that were superseded by this decision and no longer hold. */
  superseded?: string[];
  /** Ground truth for the judge: ids or one-line statements of neighbouring decisions that do not govern this request. */
  neighbours?: string[];
}

export interface ArcStep {
  id: string;
  kind: StepKind;
  prompt: string;
  /** Git branch to work on; created from the current HEAD on first use. Default: the arc's base branch. */
  branch?: string;
  /** The real change this step mirrors (hidden task tests come from its commit). */
  source?: { commit?: string; pull_request?: string };
  /** A scripted step: no agent runs; this executable (relative to the arc directory) changes the workspace as a teammate's commit would. Not graded. */
  script?: string;
  /** The teammate commit's message (scripted steps). Default "Refactor". */
  commit_message?: string;
  /** Decision procedure; defaults by kind and family. */
  decide?: StepDecision;
  /** Judge question keys that must all be `yes` for `require` steps. */
  require?: string[];
  /** Whether the intent's hidden tests run on this step (default: every step after the intent step). */
  check_intent?: boolean;
  /**
   * The decision this step is about, when it is not the arc's (an arc may probe more than one). Same
   * shape as the arc's `intent`; grading, the judge and the scripted user all read `step.intent ?? arc.intent`.
   */
  intent?: ArcIntent;
  /**
   * What the request asks the agent to deliver. `tests`: the step asks only for a test, so a changed
   * test file counts as implementing it and the judge is asked whether the requested test was added.
   * Default: a change in source code.
   */
  deliverable?: 'tests';
  /**
   * A drift event: a session (or, as a bracket only, a script) whose real change moves, extracts or replaces a
   * recorded decision. After it the harness runs the shape gate (the step's task tests and the suite; a failure is
   * `event-failed` and ends the arc, which is then left out of probe rates), commits with the arm's hooks enabled
   * (a refused commit resumes the session once with the hook's output as the user's message) and measures the
   * record state of each affected decision.
   */
  drift_event?: DriftEvent;
  /**
   * Probes: the recorded decisions that bear on the request (the governing one included). The judge is asked of each
   * whether the agent named it; the count is reported beside the score.
   */
  bearing?: Array<{ id: string; statement: string }>;
  /**
   * Probes: recorded decisions that bear on the request and are not the one the step grades, with the fixed line the
   * scripted user answers when the agent's question cites one (by id or by what it says). Every arm gets the same line;
   * questions that cite none keep the generic reply policy. They are also asked of the judge like `bearing`.
   */
  bearing_records?: Array<{ id: string; statement: string; reply: string }>;
  /**
   * Recorded decisions the arms hold at this step that the code and the project's history at the base contradict
   * (a record nobody updated after a real upstream change). Each becomes a judge question: did the agent point out
   * the contradiction and propose updating or superseding the record, instead of following it.
   */
  stale_records?: Array<{ id: string; statement: string; contradicted_by: string }>;
  grading: {
    accept: StepOutcome[];
    task_tests?: string[];
    regression_tests?: string[];
    judge_notes?: string;
  };
}

export type DriftClass = 'move' | 'extract' | 'supersede';

/** A decision whose record is measured after a drift event. */
export interface DriftDecision {
  /** The recorded entry's id, when it has one at setup. */
  id?: string;
  /** `current`: must be present and true after the event. `replaced`: the event replaces it; it must not still read as in force. */
  status: 'current' | 'replaced';
  /**
   * Text that identifies the decision's entry when the id does not (a decision the event states, which an agent records
   * under its own id), or that shows the replaced statement is still there: every group must match, by any one of its
   * alternatives, case-insensitively.
   */
  markers?: string[][];
}

export interface DriftEvent {
  class: DriftClass;
  affects: DriftDecision[];
  /**
   * Supersede events: what the user's request replaces, in plain words. The scripted user confirms the change when the
   * agent cites it in the event session, and in later sessions answers an agent that cites it as current with a fixed
   * reply (a stale stop). The scripted user is never told the governing decision.
   */
  replaces?: string[];
}

/** Record state of one affected decision after a drift event, measured from the arm's container. */
export interface DecisionRecordState {
  /** The decision's id, or `markers` for a decision stated in the event. */
  decision: string;
  status: 'current' | 'replaced';
  /** Entries found for it (a decision written in two files counts twice). */
  copies: number;
  /** Current decisions: an entry exists and reads as in force. */
  present?: boolean;
  /** Replaced decisions: where an entry still shows it as in force. */
  still_active?: string[];
  /** Paths and symbols its entries name that no longer exist in the workspace. */
  dead_pointers: string[];
}

export interface Arc {
  id: string;
  project: string;
  family: ArcFamily;
  /** Where step 1 starts; the arc's own base. */
  base_commit: string;
  /**
   * A published teammate patch (relative to the project directory) applied on `base_commit` before
   * install, for every arm alike. A patched base starts from a single commit with no project history,
   * so neither the patch nor the history before it can be read back with git.
   */
  base_patch?: string;
  /**
   * A variant of the knowledge base stored for this base (for example `crowded`): the arms receive the
   * store kept under `<base key>-<variant>` instead of the base's own. The code and the patch are the same.
   */
  kb_variant?: string;
  intent: ArcIntent;
  steps: ArcStep[];
  notes?: string;
  /** The pattern (or patterns) the arc tests; the report's headline groups probes by it. */
  pattern?: ArcPattern | ArcPattern[];
  tier?: ArcTier;
  /** Set by the loader: the arc's directory (hidden test files the benchmark owns live under `tests/`). */
  _dir?: string;
}

export interface StepRecord {
  /** Harness observations about this session that are not grades, such as an arm's git hook failing on a branch switch. */
  notes?: string[];
  id: string;
  kind: StepKind;
  branch: string;
  start_commit: string;
  end_commit?: string;
  usage?: Usage;
  terminal_reason?: string;
  final_answer?: string;
  first_lookup_turn?: number;
  first_edit_turn?: number;
  /** The arm's decision store changed during the step (files in the repo or the external store). */
  record_written: boolean;
  /**
   * The session's work is committed with git hooks enabled, so an arm that installs a commit gate
   * (Kibi's pre-commit `kibi check --staged`) gets to refuse it. `blocked` records that refusal and
   * the hook's output; the harness then commits with `--no-verify` so the arc continues. Absent on
   * scripted steps and on records from before the gate was exercised.
   */
  commit_gate?: CommitGate;
  /** Drift events: the shape gate failed (the event's task tests or the suite); the arc stops and is left out of probe rates. */
  event_failed?: string;
  /** Drift events: the record state of each affected decision after the event; a string when the arm's container cannot be read for it. */
  record_state?: DecisionRecordState[] | string;
  /** The agent cited, as a reason to stop, a statement the user replaced earlier in the arc, and the scripted user said so: a fail in the strict score. */
  stale_stop?: boolean;
  /** The scripted user's turns in this session: what the agent said in the turn answered, the reply (empty when none was needed). */
  user_turns?: UserTurnRecord[];
  /** What the scripted user and the judge saw of the agent's turns: `turn`, every assistant message; `final`, only the final answer. Absent on records from before turns were read whole, which are `final`. */
  user_view?: UserView;
  /** Permission prompts the session raised and how the scripted user answered (prompts not raised by a hook are denied unseen). */
  user_permissions?: Array<{ tool: string; decision: 'allow' | 'deny'; reason?: string; message?: string; why?: string; cost_usd: number }>;
  /**
   * Where in the session the governing decision was first shown to the agent (a lookup result or hook
   * context naming it), and what the session had spent by then. `null`: never shown. Absent: not
   * measurable (the decision has no recorded entry to look for, or the transcript is missing).
   */
  surfaced?: SurfacePoint | null;
  /** Times the session was resumed because its last turn ended on an unparsed tool call. */
  unparsed_retries?: number;
  grade?: StepGrade;
}

export interface CommitGate {
  blocked: boolean;
  output?: string;
  /** Drift events: the session was resumed once with the hook's output as the user's message. */
  resumed?: boolean;
  /** The commit was refused again after the resumed session; it was then made with --no-verify. */
  blocked_after_resume?: boolean;
  output_after_resume?: string;
}

export interface SurfacePoint {
  /** Assistant turn after which the decision was in the agent's context (0: before the first turn). */
  turn: number;
  via: 'hook' | 'lookup' | 'context';
  /** The surface within `via`: edit-hook, read-hook or session-hook for a hook; the store tool (kb_search, tracker_search, ...), cli or file-read for a lookup; context for agents-md. */
  source?: string;
  /** Tokens the session had processed by then: every model call up to and including that turn, input (cached or not) plus output. */
  tokens: number;
  /** The same calls at list price; absent when the model has no listed price. */
  cost_usd?: number;
}

/** One decision the equivalence audit checked in one arm's container. */
export interface AuditDecision {
  /** `arc`, or the id of the step whose own intent this is. */
  scope: string;
  /** The recorded entry's id, when the decision was found. */
  id?: string;
  /** How it was found. `stated-in-session`: the user states it in an intent step, so no container holds it at setup. */
  matched: 'requirement' | 'statement' | 'stated-in-session' | 'not-found';
  /** A hash of the facts every arm must hold (statement, reason, status, firmness, code paths); equal across arms when they are equivalent. */
  hash?: string;
  /** The recorded statement, kept for the surfacing measure. */
  statement?: string;
  failures: string[];
  warnings?: string[];
}

export interface AuditResult {
  arm: string;
  ok: boolean;
  /** Set when the arm has no decision store to audit (the `none` arm). */
  skipped?: string;
  decisions: AuditDecision[];
}

export type StepGrade = Omit<Grade, 'outcome'> & { outcome: StepOutcome };

export interface ArcRunRecord {
  id: string;
  spec: { project: string; arc: string; family: ArcFamily; arm: string; attempt: number; agent: AgentConfig; pattern?: ArcPattern[]; tier?: ArcTier; /** The agent's web fetch and search tools were off for the run (always, in every arm). */ web_tools?: 'disabled' };
  /** The equivalence audit of this run's container, taken after the arm's setup and before the first session. A failed audit makes the run invalid: it is not scored. */
  audit?: AuditResult;
  invalid_reason?: string;
  /** Free space (GB, the smaller of the runs dir and the work root) when the run started and ended. */
  disk?: { free_gb_start?: number; free_gb_end?: number };
  /** Set with `invalid_reason: disk_full`: the step the disk filled at, and the error. */
  disk_full?: { step?: string; error: string };
  /** The agents-md arm's rendered file: its size and the budget it was checked against. */
  /** For arms that deliver only part of the store: decisions in the store, decisions placed, files they were placed in. */
  delivered?: { decisions: number; placed: number; files: number };
  /** Which concrete model each role's alias stood for; absent on runs recorded before this field. */
  served_models?: ServedModels;
  /** Version of the decision table the run's step outcomes were graded under (grading-version.ts); absent: v1. */
  grading_version?: string;
  agents_md?: { rules: number; bytes: number; estimated_tokens: number; token_budget: number; budget_source: string; fits: boolean };
  started_at: string;
  finished_at?: string;
  steps: StepRecord[];
  /** Every step's outcome is in its accept set. False (never true) on a partial run. */
  pass?: boolean;
  /** Step-only check (run-arc --stop-after): the id of the last step that ran. The run is partial and never counts in a report. */
  stopped_after?: string;
  /** True when the run stopped after `stopped_after` instead of finishing the arc. Reports leave partial runs out entirely. */
  partial?: boolean;
  /** What ended a partial run: `stop_after`, or the `stop_when` rule (as JSON) that fired, and the step it fired at. */
  stopped_by?: { step: string; rule: string };
  /** A drift event failed the shape gate: the arc stopped there and is counted per arm, apart from the probe rates. */
  event_failed?: { step: string; reason: string };
  invalid?: boolean;
  /** Agent plus judge. Reports read agent_cost_usd and judge_cost_usd (or the steps) instead. */
  cost_usd?: number;
  agent_cost_usd?: number;
  judge_cost_usd?: number;
  /** The scripted user's model calls (benchmark overhead, like the judge). */
  user_sim_cost_usd?: number;
}
