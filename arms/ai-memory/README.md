# Arm `ai-memory`

Decisions live in [ai-memory](https://github.com/akitaonrails/ai-memory) (one Rust binary, version pinned in
`versions.env`): a Markdown wiki per project, kept in git and indexed in SQLite FTS5, entity and graph search,
no LLM calls by default. It is installed the way its own `ai-memory setup` installs it for a user, for the agent
host the run uses:

- an HTTP server on loopback with a bearer token (`ai-memory serve --transport http`), run by the harness for the
  length of an arc (`host.json` `service`, `serve`), on a port the setup chose for the run;
- for OpenCode: the lifecycle-capture plugin (`ai-memory-opencode2.ts`, prompts, tool calls and session boundaries
  captured into the store, session-start brief and handoffs), the MCP entry and ai-memory's Agent Skills, written
  by `ai-memory setup --yes --no-service --agent open-code` into a home of the run's own (`<run>/aim-home`), which
  the harness lays over each session's isolated OpenCode home (`opencode_home_overlay`). OpenCode's major version
  is probed by the installer, as it is for a user;
- for Claude Code: the binary's session-aware stdio bridge (`ai-memory mcp-bridge`) as the MCP server. Its Claude
  Code hooks are not installed (the harness runs Claude Code with its own settings), so on that host the arm is
  MCP-only.

- `setup` writes one wiki page per rule (`decisions/<component>/<id>.md`, kind `decision`, tagged with status and
  firmness), the rule worded as the memory arm words it (`seed-store.ts notes`), through the server's own
  `memory_write_page` into workspace `default`, project = the checkout's folder name (the project's name, which is
  what ai-memory resolves a checkout without a remote to). A seeded store is cached per note set.
- `export` writes every page the wiki holds (`<run>/store-export.json`) from the wiki's Markdown files, the store's
  source of truth; the equivalence audit and the store-write check read it, and the harness hashes the wiki before
  and after each session, leaving out the pages ai-memory writes by itself: session summaries (`sessions/`), the
  event log (`log-<year>-<month>.md`), lint reports (`_lint/`) and scope metadata (`_meta.md`).
- No LLM is configured, which is ai-memory's default (its consolidation and "dream" features are opt-in).

Stands for: ai-memory, and hook-capturing cross-agent memory for coding agents.
