#!/usr/bin/env bash

set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <ENV_VAR_NAME>"
  exit 1
fi

var_name="$1"
var_value="${!var_name:-}"

if [[ -z "$var_value" ]]; then
  echo "Error: environment variable '$var_name' is missing."
  echo "Hint: export $var_name='...base64...'"
  exit 1
fi

tmp_file="$(mktemp "${TMPDIR:-/tmp}/arte-json-XXXXXX.json")"
cleanup() {
  rm -f "$tmp_file"
}
trap cleanup EXIT

decode_base64() {
  local input="$1"
  local output="$2"

  if printf '%s' "$input" | base64 --decode > "$output" 2>/dev/null; then
    return 0
  fi
  if printf '%s' "$input" | base64 -d > "$output" 2>/dev/null; then
    return 0
  fi
  if printf '%s' "$input" | base64 -D > "$output" 2>/dev/null; then
    return 0
  fi
  return 1
}

if ! decode_base64 "$var_value" "$tmp_file"; then
  echo "Error: '$var_name' is not valid base64."
  exit 1
fi

if ! node -e 'const fs=require("fs"); JSON.parse(fs.readFileSync(process.argv[1],"utf8"));' "$tmp_file" >/dev/null 2>&1; then
  echo "Error: decoded '$var_name' is not valid JSON."
  exit 1
fi

echo "OK: '$var_name' is valid base64 JSON."
