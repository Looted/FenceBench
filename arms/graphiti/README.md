# Arm `graphiti`

Decisions live in a [Graphiti](https://github.com/getzep/graphiti) temporal knowledge graph, run the way its MCP
server's README runs it: FalkorDB in Docker (image pinned in `versions.env`) and the MCP server (`mcp_server/` at a
pinned commit, installed from its `uv.lock`) over HTTP, with its default `config.yaml`: its entity types, an LLM that
extracts entities and facts from each episode, and an embedder. The agent reaches it over MCP with the server's own
tools and descriptions (add_memory, search_nodes, search_memory_facts, get_episodes, delete_episode, ...).

- The LLM and embedder are the benchmark's tool model endpoint (`llm.env`): an OpenAI-compatible base URL from
  `FENCEBENCH_TOOL_LLM_BASE_URL` (or `MEM0_LLM_BASE_URL`), chat model `FENCEBENCH_TOOL_LLM_MODEL` (default `coder`),
  embedding model `FENCEBENCH_TOOL_EMBED_MODEL` (default `embed`), key from the environment only. The embedder's
  dimensions are asked of the endpoint and written into the run's config, the only change to the server's config
  besides its port and database address.
- `setup` adds one episode per rule, the rule worded as the memory arm words it (`seed-store.ts notes`), to the
  project's group through the server's own `add_memory`, waits for the server to extract them all and checks that
  every episode is in the graph. The seeded graph is cached per commit, image, models, dimensions and note set; the
  run gets a copy (`<run>/gr-data`).
- `serve` runs the stack for the length of an arc (the arm's `service`): FalkorDB in a container of the run's own on
  the run's data directory, and the MCP server. Stopping it saves the graph and removes the container.
- The server has no default group and its tools require one, so the convention sentence names the group: the project
  folder's name.
- `add_memory` returns before the episode is extracted. `settle` waits until the server has finished what it queued
  (it reports this only in its log), so a session's writes are in the graph before it is snapshotted and before the
  next session, as they would be by a user's next session.
- `export` writes the group's episodes (`<run>/store-export.json`) for the equivalence audit and the store-write
  check; the harness hashes the same export before and after each session.

Stands for: Graphiti, and temporal knowledge-graph memory servers that extract entities and facts with an LLM.
