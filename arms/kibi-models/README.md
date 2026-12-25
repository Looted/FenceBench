# kibi-models

The `kibi` arm with Kibi's built-in offline models turned on. Its counterpart is the plain `kibi` arm, which
declines the search-hints plugin and does not install local-semantic. Everything else is the same setup
([../kibi/setup](../kibi/setup)).

- **Search hints** (`@getkibi/plugin-search-hints`): a dependency of `kibi-cli`, left on, its default.
- **Local semantic** (`@getkibi/plugin-local-semantic`): installed with `@getkibi/plugin-sdk` as dev dependencies of
  the workspace and activated in `package.json#kibi.plugins`: semantic classifier `replace`; vocabulary alignment,
  property alignment and ontology pack `augment` (the plugin's README, and what `kibi bootstrap` offers). Another
  plugin's `replace` of the classifier is removed, since Kibi allows one.

Needs a source build: `KIBI_SOURCE_PACKS` must hold the `getkibi-plugin-local-semantic` and `getkibi-plugin-sdk`
packs, or the setup fails. The packs are copied to `packs/` beside the workspace. The `package.json` and lockfile
changes are committed with the rest of the setup, so the agent's diff does not include them.

The run directory records `search-hints.txt`, `local-semantic.txt` and `local-semantic-install.log`.
The plugin is installed after the rules are imported, so importing them does not use its models.
