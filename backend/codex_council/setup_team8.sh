#!/usr/bin/env bash
set -euo pipefail

ROOT="/Users/ijunseo/Downloads/Arte Codex/backend"

ensure_worktree() {
  local branch="$1"
  local dir="$2"

  if [ -d "$dir/.git" ] || [ -f "$dir/.git" ]; then
    echo "[skip] $dir already exists"
    return
  fi

  if git -C "$ROOT" show-ref --verify --quiet "refs/heads/$branch"; then
    git -C "$ROOT" worktree add "$dir" "$branch"
  else
    git -C "$ROOT" worktree add "$dir" -b "$branch" main
  fi

  git -C "$dir" config core.hooksPath .githooks || true
}

ensure_worktree "codex/leader" "/Users/ijunseo/Downloads/ArteCodex_backend_codex0"
ensure_worktree "codex/planner" "/Users/ijunseo/Downloads/ArteCodex_backend_codex1"
ensure_worktree "codex/implementer" "/Users/ijunseo/Downloads/ArteCodex_backend_codex2"
ensure_worktree "codex/reviewer" "/Users/ijunseo/Downloads/ArteCodex_backend_codex3"
ensure_worktree "codex/frontend" "/Users/ijunseo/Downloads/ArteCodex_backend_codex4"
ensure_worktree "codex/data" "/Users/ijunseo/Downloads/ArteCodex_backend_codex5"
ensure_worktree "codex/security" "/Users/ijunseo/Downloads/ArteCodex_backend_codex6"
ensure_worktree "codex/release" "/Users/ijunseo/Downloads/ArteCodex_backend_codex7"

echo
git -C "$ROOT" worktree list
