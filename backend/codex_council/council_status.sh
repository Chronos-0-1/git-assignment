#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

base_branch="codex/leader"
if ! git show-ref --verify --quiet "refs/heads/$base_branch"; then
  base_branch="main"
fi

branches=(
  "codex/leader"
  "codex/planner"
  "codex/implementer"
  "codex/frontend"
  "codex/data"
  "codex/security"
  "codex/reviewer"
  "codex/release"
  "codex/validator"
)

echo "BASE: $base_branch"
printf "%-20s %-10s %-10s %-12s %s\n" "BRANCH" "AHEAD" "BEHIND" "COMMIT" "SUBJECT"
for b in "${branches[@]}"; do
  if ! git show-ref --verify --quiet "refs/heads/$b"; then
    printf "%-20s %-10s %-10s %-12s %s\n" "$b" "-" "-" "-" "(missing)"
    continue
  fi
  read -r behind ahead < <(git rev-list --left-right --count "$base_branch"..."$b")
  sha="$(git rev-parse --short "$b")"
  subject="$(git log -1 --pretty=%s "$b")"
  printf "%-20s %-10s %-10s %-12s %s\n" "$b" "$ahead" "$behind" "$sha" "$subject"
done

echo
for pair in \
  "codex/planner:codex_council/planner.md" \
  "codex/implementer:codex_council/implementer.md" \
  "codex/frontend:codex_council/frontend.md" \
  "codex/data:codex_council/data.md" \
  "codex/security:codex_council/security.md" \
  "codex/reviewer:codex_council/challenge.md" \
  "codex/reviewer:codex_council/reviewer.md" \
  "codex/release:codex_council/release.md" \
  "codex/validator:codex_council/qa.md" \
  "codex/leader:codex_council/decision.md"
do
  branch="${pair%%:*}"
  file="${pair#*:}"
  echo "----- $branch / $file -----"
  if git cat-file -e "$branch:$file" 2>/dev/null; then
    git show "$branch:$file" | sed -n '1,16p'
  else
    echo "(file missing)"
  fi
  echo
done
