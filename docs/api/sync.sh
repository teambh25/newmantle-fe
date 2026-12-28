#!/usr/bin/env bash
# Copies the API docs in this folder from the server repo (newmantle-game).
# The originals live there: edit them there, then run this and commit.
#
#   ./docs/api/sync.sh
#   SERVER_REPO=/path/to/newmantle-game ./docs/api/sync.sh
#
# Reads the local dev branch of the server repo, so uncommitted drafts are not
# copied. A copied API may not be deployed yet.
set -euo pipefail

files=(game-v2.md stats.md)
dest="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# The shared git dir is in the main checkout, so the server repo next to it is
# found from a worktree in another folder too.
git_dir="$(git -C "$dest" rev-parse --path-format=absolute --git-common-dir)"
server="${SERVER_REPO:-$(dirname "$(dirname "$git_dir")")/newmantle-game}"

if ! git -C "$server" rev-parse --verify --quiet dev >/dev/null; then
  echo "No server repo with a dev branch at $server. Set SERVER_REPO." >&2
  exit 1
fi

# Read everything first, so a missing file leaves the current copies as they are.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
for f in "${files[@]}"; do
  git -C "$server" show "dev:docs/api/$f" >"$tmp/$f"
done
for f in "${files[@]}"; do
  cat "$tmp/$f" >"$dest/$f"
done

echo "Copied ${files[*]} from $server (dev $(git -C "$server" rev-parse --short dev))"
