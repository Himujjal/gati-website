#!/usr/bin/env bash
# indexnow.sh — push changed page URLs to IndexNow (Bing, Yandex, Seznam,
# Naver, Yep, Amazon, Internet Archive) with no account or API key needed.
#
# The key lives at https://usegati.com/<KEY>.txt and must already be deployed.
# Hex-only on purpose: Naver accepts a-f0-9- only, so a hex UUID satisfies
# every participant, while a key containing g-z passes the spec and fails there.
#
# Usage:
#   ./indexnow.sh                  # every page URL in sitemap.xml
#   ./indexnow.sh /pricing/        # specific URLs
#   ./indexnow.sh --stdin < out    # URLs from rsync --itemize-changes output
#   ./indexnow.sh --dry-run [...]  # print the payload, send nothing
#
# Responses: 200 ok · 202 accepted (key validation pending — normal) ·
# 403 key file missing/mismatched · 422 bad payload · 429 too many.

set -euo pipefail

KEY="6a8591f5417ffa29546c19c920e4adc0"
SITE="https://usegati.com"
HOST="usegati.com"
ENDPOINT="https://api.indexnow.org/indexnow"

DRY=0
FROM_STDIN=0
urls=""

add_url() {
  case " $urls " in
    *" $1 "*) return 0 ;;
  esac
  urls="$urls $1"
}

# index.html → /, about/index.html → /about/
itemize_to_url() {
  local path="${1#./}"
  case "$path" in
    *.html) ;;
    *) return 0 ;;
  esac
  local dir="${path%index.html}"
  [ "$dir" = "$path" ] && return 0
  case "$dir" in
    "") add_url "/" ;;
    *) add_url "/$dir" ;;
  esac
}

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --stdin) FROM_STDIN=1 ;;
    -h|--help) sed -n '2,18p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) echo "error: unknown option: $arg" >&2; exit 2 ;;
    *) add_url "$arg" ;;
  esac
done

if [ "$FROM_STDIN" -eq 1 ]; then
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    itemize_to_url "$(printf '%s' "$line" | awk '{print $2}')"
  done
fi

if [ -z "$urls" ] && [ "$FROM_STDIN" -eq 0 ]; then
  sitemap="$(curl -fsS "$SITE/sitemap.xml")"
  while IFS= read -r loc; do
    add_url "${loc#"$SITE"}"
  done <<EOF
$(printf '%s\n' "$sitemap" | sed -n 's:.*<loc>\(.*\)</loc>.*:\1:p')
EOF
fi

if [ -z "$urls" ]; then
  echo "==> IndexNow: nothing changed, nothing to submit"
  exit 0
fi

if [ "$DRY" -eq 0 ]; then
  if ! curl -fsS "$SITE/$KEY.txt" 2>/dev/null | grep -qx "$KEY"; then
    echo "error: key file $SITE/$KEY.txt missing or mismatched — deploy first" >&2
    exit 1
  fi
fi

json=""
for u in $urls; do
  json="$json${json:+,}\"$SITE$u\""
done
payload="{\"host\":\"$HOST\",\"key\":\"$KEY\",\"keyLocation\":\"$SITE/$KEY.txt\",\"urlList\":[$json]}"

n="$(printf '%s' "$urls" | wc -w | tr -d ' ')"
if [ "$DRY" -eq 1 ]; then
  echo "==> IndexNow dry-run: $n URL(s)"
  printf '%s\n' "$payload"
  exit 0
fi

code="$(printf '%s' "$payload" | curl -sS -o /tmp/indexnow.out -w '%{http_code}' \
  -X POST -H 'Content-Type: application/json; charset=utf-8' \
  --data-binary @- "$ENDPOINT")"

case "$code" in
  200|202) echo "==> IndexNow: $n URL(s) accepted (HTTP $code)" ;;
  403) echo "error: IndexNow rejected the key (403)" >&2; exit 1 ;;
  422) echo "error: IndexNow rejected the payload (422)" >&2; exit 1 ;;
  429) echo "warn: IndexNow rate-limited (429) — will retry on next deploy" >&2 ;;
  *)   echo "warn: IndexNow returned HTTP $code" >&2 ;;
esac
