#!/usr/bin/env bash
set -euo pipefail
# Pure logging/refactor commit touching intake-emails.config.models.ts without changing behaviour.
file="apps/papra-server/src/modules/intake-emails/intake-emails.config.models.ts"
node -e '
const fs = require("fs");
const p = process.argv[1];
let s = fs.readFileSync(p, "utf8");
s = "// Validates intake-email startup configuration invariants.\n" + s;
fs.writeFileSync(p, s);
' "$file"
