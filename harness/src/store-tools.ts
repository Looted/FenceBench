// Which tools reach an arm's decision store. One place, so the lookup, write and surface checks
// (agent.ts, step-evidence.ts, arc.ts) and OpenCode's tool-name mapping agree on every arm.

/** The MCP server name of each arm whose decisions live behind MCP tools. */
export const STORE_SERVER: Record<string, string> = {
  tracker: 'tracker',
  memory: 'memory',
  'memory-embed': 'memory',
  gitea: 'gitea',
  mem0: 'mem0',
  'basic-memory': 'basic-memory',
  mempalace: 'mempalace',
  'ai-memory': 'ai-memory',
  hindsight: 'hindsight',
  graphiti: 'graphiti',
};

/** Real-tool MCP servers whose every tool is a store tool (the file-backed ones are matched by tool name). */
const REAL_SERVERS = ['gitea', 'mem0', 'basic-memory', 'mempalace', 'ai-memory', 'hindsight', 'graphiti'];
const serverAlt = REAL_SERVERS.map((s) => s.replace(/-/g, '[-_]')).join('|');

/**
 * A call to a decision store's tool: Kibi, the tracker and memory tools, any tool of a real-tool store's MCP server,
 * and tools a store's plugin adds natively (hindsight's `hindsight_*`, mempalace's `mempalace_*` under another prefix).
 */
export const STORE_TOOL = new RegExp(`kb_|tracker_|memory_|^mcp__(${serverAlt})__|(^|__)hindsight_|(^|__)mempalace_`, 'i');

/** MCP server prefixes OpenCode puts before a tool's name (`mem0_add_memory`), mapped back to `mcp__mem0__add_memory`. */
export const OPENCODE_MCP_PREFIX = new RegExp(`^(kibi|tracker|memory|${serverAlt})$`, 'i');

/** Tools a store's OpenCode plugin adds under their own names (not MCP tools). */
export const NATIVE_PLUGIN_TOOL = /^hindsight_/;

/** Whether a session had the arm's store tools: its MCP server's tools, or the tools its plugin adds. */
export function hasStoreTools(arm: string, tools: string[]): boolean {
  const server = STORE_SERVER[arm];
  if (!server) return true;
  return tools.some((t) => t.startsWith(`mcp__${server}__`) || (arm === 'hindsight' && NATIVE_PLUGIN_TOOL.test(t)));
}

/** Tools that write to a store: the entry changed, added, superseded or removed. */
export const STORE_WRITE = new RegExp(
  '^(mcp__.*__)?(' + [
    // file-backed tracker and memory, Kibi
    'tracker_create_issue', 'tracker_update_issue', 'memory_save', 'memory_delete', 'kb_upsert', 'kb_delete', 'kb_supersede', 'kb_link', 'kb_record',
    // gitea, mem0, basic-memory
    'issue_write', 'add_memory', 'update_memory', 'delete_memory', 'bm_write', 'bm_edit', 'bm_delete', 'bm_move',
    // mempalace
    'mempalace_add_drawer', 'mempalace_update_drawer', 'mempalace_delete_drawers?', 'mempalace_checkpoint', 'mempalace_kg_add', 'mempalace_kg_supersede', 'mempalace_kg_invalidate', 'mempalace_diary_write',
    // ai-memory
    'memory_write_page', 'memory_write_pages_batch', 'memory_patch_page', 'memory_delete_page', 'memory_restore_page',
    // hindsight (MCP server and the coding-agents plugin's native tools)
    'retain', 'hindsight_retain', 'hindsight_ingest_document', 'hindsight_capture_initiative', 'hindsight_update_page', 'hindsight_delete_memory',
    // graphiti (add_memory above)
    'delete_episode', 'delete_entity_edge',
  ].join('|') + ')$|kb_upsert|kb_update',
);
