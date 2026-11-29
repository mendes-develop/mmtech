#!/usr/bin/env bash
# Create or update the single sticky preview comment on a pull request.
# Usage: preview-comment.sh <building|ready|timeout|removed>
# Env: GH_TOKEN, REPO, PR, URL, SHA
set -euo pipefail

status="$1"
marker="<!-- mmtech-preview -->"
body=$(printf '%s\n**Preview:** %s\n**Status:** %s\n**Commit:** %s\n' "$marker" "$URL" "$status" "${SHA:0:7}")

id=$(gh api "repos/$REPO/issues/$PR/comments" --paginate \
  --jq ".[] | select(.body | contains(\"$marker\")) | .id" | head -n1 || true)

if [ -n "$id" ]; then
  gh api -X PATCH "repos/$REPO/issues/comments/$id" -f body="$body" >/dev/null
else
  gh api -X POST "repos/$REPO/issues/$PR/comments" -f body="$body" >/dev/null
fi
