# Arm `mempalace`

Decisions live in [MemPalace](https://github.com/MemPalace/mempalace) (the open-source `mempalace` package, run
locally, version pinned in `requirements.lock`): verbatim "drawers" filed by wing and room in ChromaDB with its
default embedding model (all-MiniLM-L6-v2), searched by meaning and keywords, plus a temporal knowledge graph.
The agent reaches it over MemPalace's own full MCP server (`mempalace-mcp`, its default and recommended setup,
47 tools) with its own tool descriptions. No LLM calls.

- `setup` files one drawer per rule, the rule worded as the memory arm words it (`seed-store.ts notes`), in the
  project's wing and a room per component, through the server's own `mempalace_add_drawer` (which checks for
  duplicates first, as it does for an agent). A seeded palace is cached per note set; the run gets a copy
  (`<run>/mempalace/palace`).
- The server runs with a home of its own in the cache (`cache/mempalace/home`), where MemPalace keeps its config
  and the embedding model, so the model is downloaded once and never from a session.
- MemPalace ships auto-save hooks for Claude Code, Codex and Cursor only, and a multi-agent coordination block
  (`mempalace rules`). Neither is installed: the hooks would make the arm differ between agent hosts, and the
  coordination block is about agents handing work to each other. The arm gets the memory arms' convention sentence.
- `export` writes what the palace holds, one item per drawer (`<run>/store-export.json`); the equivalence audit
  and the store-write check read it, and the harness hashes it before and after each session.

Stands for: MemPalace, and verbatim-memory MCP servers with semantic search.
