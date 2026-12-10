#!/usr/bin/env bash
# rebuild-s4.sh <fencebench clone> <run dir> <out dir>
# Rebuilds a kibi run's workspace as it stood at the start of s4: base + hide-why patch, the seeded KB,
# the kibi arm's setup (with the run's own installed Kibi), then s1 and s2 diffs and the s3 teammate
# rename, each followed by the arm's before-commit step and a commit. Touches nothing outside <out dir>.
set -uo pipefail
fb="$1"; run="$2"; out="$3"; krun="${4:-$2}"
P="$fb/projects/papra"
ws="$out/papra"; rules="$out/rules"; srun="$out/run"
rm -rf "$out"; mkdir -p "$rules" "$srun"
export GIT_AUTHOR_NAME=bench GIT_AUTHOR_EMAIL=bench@example.invalid GIT_COMMITTER_NAME=bench GIT_COMMITTER_EMAIL=bench@example.invalid
g() { git -C "$ws" "$@"; }
git clone --quiet --shared --no-checkout ~/fb/cache/repos/papra.git "$ws"
g checkout --quiet -B main e7acb46f9bc6ca0890092a88505e083e8b516774
g remote remove origin
g apply --whitespace=nowarn "$P/patches/hide-why.patch"
g checkout --quiet --orphan o && g add -A && g commit --quiet --no-verify -m "Initial commit" && g branch --quiet -M o main
cd "$ws"
FENCEBENCH_MODE=arc FENCEBENCH_BASE_KEY=e7acb46f9bc6-hide-why bash "$P/arm-prepare.sh" "$ws" kibi "$rules" "$srun" || { echo "arm-prepare failed"; exit 1; }
K="$krun/kibi/node_modules/.bin"
export PATH="$K:$PATH"
mkdir -p node_modules/.bin && ln -sf "$K/kibi" node_modules/.bin/kibi
kibi init > "$out/init.log" 2>&1 || { echo "init failed"; tail -5 "$out/init.log"; }
if [ -f .kb/manifest.json ]; then kibi migrate --yes > "$out/migrate.log" 2>&1 || { echo "migrate failed"; tail -5 "$out/migrate.log"; }; fi
node "$fb/harness/src/arm-tools/kibi-import.ts" "$ws" "$rules" "$srun" > "$out/import.log" 2>&1 || { echo "import failed"; tail -5 "$out/import.log"; }
node -e '
  const fs = require("fs"); const p = JSON.parse(fs.readFileSync("package.json", "utf8"));
  p.kibi = p.kibi ?? {}; p.kibi.level = "remember";
  const pkg = fs.existsSync(process.argv[1]) ? "@getkibi/plugin-search-hints" : "kibi-plugin-search-hints";
  const d = new Set(p.kibi.declinedPlugins ?? []); d.add(pkg); p.kibi.declinedPlugins = [...d];
  fs.writeFileSync("package.json", JSON.stringify(p, null, 2) + "\n");' "$krun/kibi/node_modules/@getkibi/plugin-search-hints"
g add -A && g commit --quiet --no-verify -m "Set up project tooling"
bc() { kibi sync --refresh-symbol-coordinates > "$out/sync-$1.log" 2>&1 || echo "sync $1 rc=$?"; g add -A; g commit --quiet --no-verify --allow-empty -m "$1"; }
for s in s1 s2; do
  p="$run/steps/$s/diff.patch"
  if [ -s "$p" ]; then
    g apply --whitespace=nowarn "$p" 2>"$out/apply-$s.err" || g apply --whitespace=nowarn --3way "$p" 2>>"$out/apply-$s.err" || { echo "apply $s failed:"; head -5 "$out/apply-$s.err"; g apply --whitespace=nowarn --reject "$p" 2>>"$out/apply-$s.err"; }
  fi
  bc "$s"
done
mkdir -p "$out/kb-before-s3"; cp -r .kb/relationships .kb/symbols.yaml "$out/kb-before-s3/"
bash "$P/arcs/invite-daily-cap-ms/teammate.sh" "$ws" > "$out/teammate.log" 2>&1
bc s3
echo "rebuilt $(g rev-parse --short HEAD) reqs=$(ls .kb/requirements | wc -l)"
