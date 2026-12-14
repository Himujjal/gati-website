#!/usr/bin/env bash
#
# Local dev server for the Astro site (marketing pages + /docs/).
#
# Astro's dev server does the work: real HMR for Astro components and instant
# refresh for the Markdown docs collection. Nothing is copied or symlinked —
# pages come from src/pages, docs from src/content/docs, and styles.css/script.js
# from public/ exactly as they ship.
#
# Usage:
#   ./run.sh                 # serve http://127.0.0.1:4321
#   PORT=4000 ./run.sh       # serve on a different port
#   ./run.sh [args...]       # extra args passed to astro dev, e.g. --open
#
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

if ! command -v bun >/dev/null 2>&1; then
  echo "error: bun not found in PATH (install: https://bun.com)" >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "==> Installing dependencies (first run)"
  bun install
fi

exec bunx astro dev --host 127.0.0.1 --port "${PORT:-4322}" "$@"
