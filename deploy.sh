#!/usr/bin/env bash
#
# Build the Astro site and deploy it (usegati.com) from this computer to
# gati-01 over SSH, verify live HTTP 200, and back up the source to GitHub
# (origin/main). Caddy bind-mounts ~/gati-deploy/website at /srv/website and
# serves it as static files, so the synced build output goes live immediately
# without GitHub CI or a container rebuild.
#
# Usage:
#   ./deploy.sh [options]
#
# Options:
#   -n, --dry-run          Preview the build, rsync and git backup
#   -m, --message <msg>    Commit message when working tree has changes
#       --host <host>      SSH host alias (default: GATI_DEPLOY_HOST or gati-01)
#       --no-build         Reuse the existing dist/ instead of rebuilding
#       --no-verify        Skip the post-deploy HTTP check
#       --no-indexnow      Skip the post-deploy IndexNow submission
#       --no-push          Skip committing and pushing git backup to main
#   -h, --help             Show this help
#
# Environment overrides:
#   GATI_DEPLOY_HOST       SSH host alias (default: gati-01)
#   REMOTE_DIR             Remote document root (default: ~/gati-deploy/website)
#   SITE_URL               URL to verify after sync (default: https://usegati.com)
#   GIT_REMOTE             Git backup remote (default: origin)
#   GIT_BRANCH             Git backup branch (default: main)

set -euo pipefail

DRY_RUN=0
VERIFY=1
PUSH=1
INDEXNOW=1
BUILD=1
COMMIT_MSG=""
HOST="${GATI_DEPLOY_HOST:-gati-01}"
REMOTE_DIR="${REMOTE_DIR:-~/gati-deploy/website}"
SITE_URL="${SITE_URL:-https://usegati.com}"
GIT_REMOTE="${GIT_REMOTE:-origin}"
GIT_BRANCH="${GIT_BRANCH:-main}"

print_help() {
  cat <<'EOF'
Build the Astro site and deploy it (usegati.com) from this computer to gati-01
over SSH, verify live HTTP 200, and back up the source to GitHub (origin/main).

Usage:
  ./deploy.sh [options]

Options:
  -n, --dry-run          Preview the build, rsync and git backup
  -m, --message <msg>    Commit message when working tree has changes
      --host <host>      SSH host alias (default: GATI_DEPLOY_HOST or gati-01)
      --no-build         Reuse the existing dist/ instead of rebuilding
      --no-verify        Skip the post-deploy HTTP check
      --no-indexnow      Skip the post-deploy IndexNow submission
      --no-push          Skip committing and pushing git backup to main
  -h, --help             Show this help

Environment overrides:
  GATI_DEPLOY_HOST       SSH host alias (default: gati-01)
  REMOTE_DIR             Remote document root (default: ~/gati-deploy/website)
  SITE_URL               URL to verify after sync (default: https://usegati.com)
  GIT_REMOTE             Git backup remote (default: origin)
  GIT_BRANCH             Git backup branch (default: main)
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    -n|--dry-run)
      DRY_RUN=1
      shift
      ;;
    -m|--message)
      if [ "$#" -lt 2 ] || [ -z "$2" ]; then
        echo "error: $1 requires a commit message" >&2
        exit 2
      fi
      COMMIT_MSG="$2"
      shift 2
      ;;
    --host)
      if [ "$#" -lt 2 ] || [ -z "$2" ]; then
        echo "error: --host requires a value" >&2
        exit 2
      fi
      HOST="$2"
      shift 2
      ;;
    --no-build)
      BUILD=0
      shift
      ;;
    --no-verify)
      VERIFY=0
      shift
      ;;
    --no-indexnow)
      INDEXNOW=0
      shift
      ;;
    --no-push)
      PUSH=0
      shift
      ;;
    -h|--help)
      print_help
      exit 0
      ;;
    -*)
      echo "error: unknown option: $1" >&2
      echo "Run with --help for usage." >&2
      exit 2
      ;;
    *)
      echo "error: unexpected argument: $1" >&2
      exit 2
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$SCRIPT_DIR/dist"

push_to_main() {
  if ! command -v git >/dev/null 2>&1; then
    echo "error: missing required command: git (use --no-push to skip git backup)" >&2
    exit 1
  fi

  if ! git -C "$SCRIPT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "error: $SCRIPT_DIR is not a git repository (use --no-push to skip git backup)" >&2
    exit 1
  fi

  local current_branch
  current_branch="$(git -C "$SCRIPT_DIR" rev-parse --abbrev-ref HEAD)"
  if [ "$current_branch" != "$GIT_BRANCH" ]; then
    echo "error: currently on branch '$current_branch'; switch to '$GIT_BRANCH' or pass --no-push" >&2
    exit 1
  fi

  local commit_msg="$COMMIT_MSG"
  if [ -z "$commit_msg" ]; then
    commit_msg="deploy: $(date -u '+%Y-%m-%d %H:%M UTC')"
  fi

  local status_out ahead=0
  status_out="$(git -C "$SCRIPT_DIR" status --porcelain)"
  if git -C "$SCRIPT_DIR" rev-parse --verify "${GIT_REMOTE}/${GIT_BRANCH}" >/dev/null 2>&1; then
    ahead="$(git -C "$SCRIPT_DIR" rev-list --count "${GIT_REMOTE}/${GIT_BRANCH}..HEAD")"
  else
    ahead=1
  fi

  if [ "$DRY_RUN" -eq 1 ]; then
    if [ -n "$status_out" ]; then
      echo "==> Dry-run git backup: would stage & commit changes on ${GIT_BRANCH}:"
      git -C "$SCRIPT_DIR" status --short
      echo "    commit message: $commit_msg"
      echo "    + git push ${GIT_REMOTE} ${GIT_BRANCH}"
    elif [ "$ahead" -gt 0 ]; then
      echo "==> Dry-run git backup: would push ${ahead} commit(s) to ${GIT_REMOTE}/${GIT_BRANCH}:"
      echo "    + git push ${GIT_REMOTE} ${GIT_BRANCH}"
    else
      echo "==> Dry-run git backup: already clean and up to date (${GIT_REMOTE}/${GIT_BRANCH})"
    fi
    return 0
  fi

  if [ -n "$status_out" ]; then
    echo "==> Committing changes to ${GIT_BRANCH}"
    git -C "$SCRIPT_DIR" add -A
    git -C "$SCRIPT_DIR" commit -m "$commit_msg"
    ahead=$((ahead + 1))
  fi

  if [ "$ahead" -gt 0 ]; then
    echo "==> Pushing backup to ${GIT_REMOTE}/${GIT_BRANCH}"
    git -C "$SCRIPT_DIR" push "$GIT_REMOTE" "$GIT_BRANCH"
    echo "==> Git backup pushed: ${GIT_REMOTE}/${GIT_BRANCH}"
  else
    echo "==> Git backup already up to date (${GIT_REMOTE}/${GIT_BRANCH})"
  fi
}

if [ ! -f "$SCRIPT_DIR/astro.config.mjs" ]; then
  echo "error: astro.config.mjs not found in $SCRIPT_DIR; refusing to run" >&2
  exit 1
fi

for cmd in rsync ssh; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "error: missing required command: $cmd" >&2
    exit 1
  fi
done

if [ "$DRY_RUN" -eq 0 ] && [ "$VERIFY" -eq 1 ]; then
  if ! command -v curl >/dev/null 2>&1; then
    echo "error: missing required command: curl (use --no-verify to skip HTTP check)" >&2
    exit 1
  fi
fi

if [ "$BUILD" -eq 1 ]; then
  if ! command -v bun >/dev/null 2>&1; then
    echo "error: missing required command: bun (install: https://bun.com)" >&2
    exit 1
  fi
  echo "==> Building the Astro site"
  ( cd "$SCRIPT_DIR" && bun install --frozen-lockfile && bun run build )
fi

if [ ! -f "$DIST_DIR/index.html" ]; then
  echo "error: dist/index.html not found; run 'bun run build' first" >&2
  exit 1
fi

# The docs search index is generated from src/content/docs/**/*.md during
# `bun run build` (src/pages/docs/search-index.json.ts). Refuse to deploy if
# the build did not produce it, so search never ships stale or missing.
if [ ! -s "$DIST_DIR/docs/search-index.json" ]; then
  echo "error: dist/docs/search-index.json not found; the docs search index did not generate during build" >&2
  exit 1
fi

SSH_OPTS="ssh -o BatchMode=yes -o ConnectTimeout=10"

# dist/ holds only publishable output: the built pages plus everything copied
# from public/. Source, docs Markdown and tooling stay in git, never on the host.
RSYNC_ARGS=(
  -rlptzc
  --delete-delay
  --delay-updates
  --itemize-changes
  -e "$SSH_OPTS"
  --exclude='.DS_Store'
  --exclude='._*'
  --exclude='*.log'
  --exclude='*.bak'
  --exclude='*.tmp'
)

if [ "$DRY_RUN" -eq 1 ]; then
  RSYNC_ARGS+=(--dry-run)
  echo "==> Dry-run sync: $DIST_DIR/ -> ${HOST}:${REMOTE_DIR}/"
else
  echo "==> Deploying $DIST_DIR/ -> ${HOST}:${REMOTE_DIR}/"
  # Keep REMOTE_DIR unquoted remotely so ~ expands to the SSH user's home.
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$HOST" "mkdir -p $REMOTE_DIR"
fi

RSYNC_OUT="$(rsync "${RSYNC_ARGS[@]}" "$DIST_DIR/" "${HOST}:${REMOTE_DIR}/")"
printf '%s\n' "$RSYNC_OUT"

if [ "$DRY_RUN" -eq 1 ]; then
  if [ "$PUSH" -eq 1 ]; then
    push_to_main
  fi
  echo "==> Dry-run complete (no changes applied)"
  exit 0
fi

if [ "$VERIFY" -eq 1 ]; then
  status="$(curl -fsS -o /dev/null -w '%{http_code} (%{time_total}s)' --max-time 10 "$SITE_URL")"
  case "$status" in
    200\ *)
      echo "==> Live verified: $SITE_URL -> HTTP $status"
      ;;
    *)
      echo "error: unexpected HTTP status from $SITE_URL: $status" >&2
      exit 1
      ;;
  esac
fi

if [ "$VERIFY" -eq 1 ]; then
  docs_status="$(curl -fsS -o /dev/null -w '%{http_code}' --max-time 10 "${SITE_URL%/}/docs/")"
  if [ "$docs_status" = "200" ]; then
    echo "==> Docs verified: ${SITE_URL%/}/docs/ -> HTTP 200"
  else
    echo "error: docs route returned HTTP $docs_status" >&2
    exit 1
  fi
else
  echo "==> Deploy complete: $SITE_URL (HTTP check skipped)"
fi

if [ "$INDEXNOW" -eq 1 ] && [ -x "$SCRIPT_DIR/indexnow.sh" ]; then
  printf '%s\n' "$RSYNC_OUT" | "$SCRIPT_DIR/indexnow.sh" --stdin
fi

if [ "$PUSH" -eq 1 ]; then
  push_to_main
fi
