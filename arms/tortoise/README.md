# Arm `tortoise`

Decisions live in [Tortoise](https://github.com/daniel-ospina/tortoise), self-hosted: the `tortoise-graph` package
from PyPI (version pinned in `requirements.lock`, with its `embeddings` extra), a graph of claims (Points) with
evidence propagation and hybrid full-text and local-embedding search (BAAI/bge-small-en-v1.5). It runs the way its
README's no-Docker path runs it: the self-host daemon (`python -m tortoise.selfhost`) on an embedded FalkorDBLite
store, with the agent connected to the daemon's MCP endpoint over HTTP, at its default tool surface (34 tools in
0.2.1).

- The daemon runs as the arm's `service` for the length of an arc (`serve`), on a store of the run's own
  (`<run>/tortoise`), copied from a seeded one, with HOME in the cache (`cache/tortoise/home`), where Tortoise keeps its
  embedding model and GraphBLAS's compiled kernels, so they are fetched or built once. The agent host gets the
  endpoint from `<run>/mcp.json` (OpenCode as a remote server).
- `serve` reports ready once the daemon answers and a search has come back without an error (loading the embedding model): on a cold daemon the
  first call can run past the daemon's own wait budget, which a long-running daemon has paid before any agent
  connects. It stops FalkorDBLite's redis-server with the daemon, since that server detaches from the process group.
- `setup` writes one claim per rule, the rule worded as the memory arm words it (`seed-store.ts notes`), through the
  daemon's own `tortoise_create_entity` (type `point`), the tool an agent writes with, with the daemon's per-IP rate
  limit (100 requests a minute) off while it seeds; agent sessions get the default limit. The seeded store is cached
  per lock and note set.
- `export` lists every claim (retracted and superseded ones too) through `tortoise_list_knowledge`
  (`<run>/store-export.json`) for the equivalence audit and the store-write check. Its `--snapshot` form, which the
  harness hashes before and after each session, adds the node count per label (`tortoise_graph_overview`), so
  questions, decisions and entities count as writes as well as claims and sources. Reads leave it unchanged.
- Not used, and why: the Claude Code plugin's capture hooks (one agent host only, and off until a hosted credential
  and an opt-in are set) and the LLM extractor (`tortoise_mine_knowledge_from_session`), whose providers are DeepSeek
  and OpenRouter only, with no OpenAI-compatible endpoint setting for the benchmark's tool model. The agent writes
  claims itself; a call to the extractor fails as it would for a user with no provider key. The Docker compose path
  (daemon plus a FalkorDB sidecar) is the multi-writer deployment; each run has one agent, the single-writer case the
  embedded store is for.

Stands for: Tortoise, graph memory with belief scores and evidence that the agent writes through MCP.
