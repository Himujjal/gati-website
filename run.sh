#!/usr/bin/env bash
#
# Local dev server for this static site, with live reload.
#
# Bun has no built-in "serve this folder" command, and `bun --hot` HMR only
# applies to bundled HTML-import entrypoints — it cannot resolve this site's
# absolute asset paths (/styles.css, /script.js, …). `bunx` (Bun's runner for
# npm packages, no Node/npm install needed) runs live-server instead: plain
# static serving from the repo root plus an injected reload client (CSS
# hot-injects, HTML/JS changes reload the page). First run downloads
# live-server into Bun's cache (network needed once); nothing is added to
# this repo — no package.json, no node_modules.
#
# Usage:
#   ./run.sh                 # serve http://127.0.0.1:3000 (opens browser)
#   PORT=4000 ./run.sh       # serve on a different port
#   ./run.sh [args...]       # extra args passed to live-server, e.g. --no-browser
#
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

if ! command -v bun >/dev/null 2>&1; then
  echo "error: bun not found in PATH (install: https://bun.com)" >&2
  exit 1
fi

exec bunx live-server \
  --port="${PORT:-3000}" \
  --host=127.0.0.1 \
  --ignore=.git \
  --wait=100 \
  . "$@"
