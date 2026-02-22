#!/usr/bin/env bash
set -euo pipefail

ROOT="/Users/ijunseo/Downloads/Arte Codex/backend"

if pgrep -f 'leader_dispatch.sh|leader_dispatch_team8.sh|leader_dispatch_plus1.sh' >/dev/null 2>&1; then
  echo "ERROR: dispatch is running. stop current run first." >&2
  exit 1
fi

worktrees=(
  /Users/ijunseo/Downloads/ArteCodex_backend_codex0
  /Users/ijunseo/Downloads/ArteCodex_backend_codex1
  /Users/ijunseo/Downloads/ArteCodex_backend_codex2
  /Users/ijunseo/Downloads/ArteCodex_backend_codex3
  /Users/ijunseo/Downloads/ArteCodex_backend_codex8
)

for d in "${worktrees[@]}"; do
  [ -d "$d" ] || continue
  echo "\n=== sync $d ==="
  b="$(git -C "$d" rev-parse --abbrev-ref HEAD)"
  echo "branch: $b"
  git -C "$d" merge --no-edit main
  echo "head: $(git -C "$d" rev-parse --short HEAD)"
done

echo "\nDone."
