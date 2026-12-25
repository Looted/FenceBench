# kibi-jev

The `kibi` arm with Kibi's Jev plugin (`@getkibi/plugin-jev`, the hosted TypeSafe model). Compare it with the plain
`kibi` arm (no model plugin) and with [kibi-models](../kibi-models/README.md) (the offline models). Search hints stay
declined, as in the plain arm. Everything else is the same setup ([../kibi/setup](../kibi/setup)).

The plugin and `@getkibi/plugin-sdk` are installed as dev dependencies of the workspace and activated in
`package.json#kibi.plugins`: semantic classifier and vocabulary alignment, both `augment` (the plugin's README). The
model is called only for what Kibi's built-in providers leave unresolved, and Kibi falls back to them on a provider
failure.

Needs:

- `KIBI_SOURCE_PACKS` holding the `getkibi-plugin-jev` and `getkibi-plugin-sdk` packs (`@typesafe-ai/sdk` comes from
  npm).
- `TYPESAFE_API_KEY` in the environment the harness runs in. Do not put it in a round file.
  `KIBI_JEV_MODEL` and `KIBI_JEV_TIMEOUT_MS` are optional.

The key is not written to the workspace or the run directory by the setup. `host.json` lists it in `secret_env`: other
arms have it removed from their environment, and its value is masked in this arm's run files. The agent's own shell
does inherit it, so an agent that printed its environment would send it to its model provider.

The run directory records `jev.txt` and `jev-install.log`.
