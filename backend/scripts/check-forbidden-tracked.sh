#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

forbidden_patterns=(
  ".env"
  "prisma/dev.db*"
)

tracked_found=()
for pattern in "${forbidden_patterns[@]}"; do
  while IFS= read -r path; do
    [[ -z "$path" ]] && continue
    tracked_found+=("$path")
  done < <(git ls-files "$pattern")
done

if [[ ${#tracked_found[@]} -gt 0 ]]; then
  printf "Forbidden tracked files detected:\n" >&2
  printf " - %s\n" "${tracked_found[@]}" >&2
  exit 1
fi

echo "OK: no forbidden tracked files (.env, prisma/dev.db*)"
