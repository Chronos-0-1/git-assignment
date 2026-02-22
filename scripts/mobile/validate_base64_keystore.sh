#!/usr/bin/env bash

set -euo pipefail

required_keys=(
  "ANDROID_KEYSTORE_BASE64"
  "ANDROID_KEYSTORE_PASSWORD"
  "ANDROID_KEY_ALIAS"
  "ANDROID_KEY_PASSWORD"
)

missing_keys=()
for key in "${required_keys[@]}"; do
  if [[ -z "${!key:-}" ]]; then
    missing_keys+=("$key")
  fi
done

if [[ ${#missing_keys[@]} -gt 0 ]]; then
  missing_csv=""
  for key in "${missing_keys[@]}"; do
    if [[ -n "$missing_csv" ]]; then
      missing_csv+=", "
    fi
    missing_csv+="$key"
  done
  echo "Error: missing required environment keys: $missing_csv"
  exit 1
fi

if ! command -v keytool >/dev/null 2>&1; then
  echo "Error: keytool is not available. Install JDK and retry."
  exit 1
fi

tmp_file="$(mktemp "${TMPDIR:-/tmp}/arte-keystore-XXXXXX.jks")"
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

if ! decode_base64 "$ANDROID_KEYSTORE_BASE64" "$tmp_file"; then
  echo "Error: ANDROID_KEYSTORE_BASE64 is not valid base64."
  exit 1
fi

if keytool -list \
  -keystore "$tmp_file" \
  -storepass "$ANDROID_KEYSTORE_PASSWORD" \
  -alias "$ANDROID_KEY_ALIAS" \
  -keypass "$ANDROID_KEY_PASSWORD" \
  >/dev/null 2>&1; then
  echo "OK: Android keystore base64/value pair validation passed."
  exit 0
fi

if keytool -list \
  -keystore "$tmp_file" \
  -storepass "$ANDROID_KEYSTORE_PASSWORD" \
  >/dev/null 2>&1; then
  echo "OK: Android keystore is readable with store password (alias/key password may need verification)."
  exit 0
fi

echo "Error: Android keystore validation failed. Check base64 content, password, alias, and key password."
exit 1
