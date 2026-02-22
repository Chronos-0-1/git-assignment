#!/usr/bin/env bash

set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: $0 <input_file> <output_file>"
  exit 1
fi

input_file="$1"
output_file="$2"

if [[ ! -f "$input_file" ]]; then
  echo "Error: input file not found: $input_file"
  exit 1
fi

mkdir -p "$(dirname "$output_file")"

if base64 --help 2>/dev/null | grep -q -- "-w"; then
  base64 -w 0 "$input_file" > "$output_file"
elif base64 --help 2>/dev/null | grep -q -- "-i"; then
  base64 -b 0 -i "$input_file" > "$output_file"
else
  cat "$input_file" | base64 | tr -d '\n' > "$output_file"
fi

chmod 600 "$output_file" 2>/dev/null || true

bytes_written="$(wc -c < "$output_file" | tr -d ' ')"
echo "OK: wrote base64 output to $output_file (${bytes_written} bytes)."
