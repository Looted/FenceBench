# Arm `hindsight`

Decisions live in [Hindsight](https://github.com/vectorize-io/hindsight), self-hosted: `hindsight-api` (version pinned
in `requirements.lock`) with its embedded PostgreSQL (pg0), its local embedding model and reranker, and an LLM that
extracts facts from what is stored. The agent host is wired by Hindsight's own coding-agent integration
(`@vectorize-io/hindsight-coding-agents`, version pinned in `versions.env`), at its defaults: for OpenCode a native
plugin that injects a recall of the bank on the first prompt, gives the agent page, reflect and document-ingest tools
(`hindsight_*`), and writes each session back to the bank.

- The server runs as the arm's `service` for the length of an arc (`serve`), with HOME in the cache
  (`cache/hindsight/home`), where Hindsight keeps its models and its PostgreSQL build, so they are downloaded once.
  Each run has a database instance of its own, copied from a seeded one; instances of runs that are gone are removed.
- Its LLM is the benchmark's tool model (`llm.env`): an OpenAI-compatible endpoint from
  `FENCEBENCH_TOOL_LLM_BASE_URL` (or `MEM0_LLM_BASE_URL`), model `FENCEBENCH_TOOL_LLM_MODEL` (default `coder`), key
  from the environment only. Without one, `FENCEBENCH_HINDSIGHT_LLM_PROVIDER` names a Hindsight provider.
- `setup` ingests one document per rule, the rule worded as the memory arm words it (`seed-store.ts notes`), through
  the integration's own `hindsight_ingest_document`, then runs the integration's deepen engine on the checkout (bank
  configuration, the project's git history, pages) until its readiness check (`status.js`) reports `"synced": true`,
  the path the integration's README gives for benchmarks. The seeded instance is cached per lock, integration version,
  note set and project commit.
- The integration's installer runs with HOME set to a home of the run's own (`<run>/hs-home`), which the harness lays
  over each OpenCode session's home: the plugin entry, the runtime and its config (self-hosted, the run's server,
  `autoUpdate` off). OpenCode gets no MCP server; another agent host reaches the same bank through the integration's
  MCP server (`<run>/mcp.json`).
- One deviation from the integration's defaults: `reflectTimeoutMs` is 140000 (default 15000). The recall it injects on
  the first prompt is written by the server's LLM; with a local Qwen it took 20 to 68 s, so at the default every session
  ran without it. The value is about twice the slowest recall measured.
- `export` writes every document of the bank (`<run>/store-export.json`) for the equivalence audit and the
  store-write check. Its `--snapshot` form, which the harness hashes before and after each session, leaves out session
  transcripts, commits and the plugin's survey marker (written by the plugin and the deepen engine, not by the agent)
  and the pages (refreshed by the server).

Stands for: Hindsight, and memory servers that extract facts with an LLM and inject recall into the session.
