#!/usr/bin/env bash

set -euo pipefail

target="${1:-}"

if [[ -z "$target" ]]; then
  echo "::error:: Usage: scripts/mobile/preflight-secrets.sh <ios_staging|ios_production|android_staging|android_production>"
  exit 1
fi

required_keys=()
skip_upload_raw="${SKIP_UPLOAD:-0}"
skip_upload="false"
skip_upload_normalized="$(printf '%s' "$skip_upload_raw" | tr '[:upper:]' '[:lower:]')"
case "$skip_upload_normalized" in
  1|true|yes|y|on) skip_upload="true" ;;
esac

case "$target" in
  ios_staging)
    required_keys=(
      "VITE_API_BASE_URL"
      "IOS_APP_IDENTIFIER"
      "APPLE_TEAM_ID"
      "APP_STORE_CONNECT_API_KEY_ID"
      "APP_STORE_CONNECT_API_ISSUER_ID"
      "APP_STORE_CONNECT_API_KEY_BASE64"
      "MATCH_GIT_URL"
      "MATCH_PASSWORD"
    )
    ;;
  ios_production)
    required_keys=(
      "VITE_API_BASE_URL"
      "IOS_APP_IDENTIFIER"
      "APPLE_TEAM_ID"
      "APP_STORE_CONNECT_API_KEY_ID"
      "APP_STORE_CONNECT_API_ISSUER_ID"
      "APP_STORE_CONNECT_API_KEY_BASE64"
      "MATCH_GIT_URL"
      "MATCH_PASSWORD"
    )
    ;;
  android_staging)
    required_keys=(
      "VITE_API_BASE_URL"
      "ANDROID_PACKAGE_NAME"
      "ANDROID_VERSION_CODE"
      "ANDROID_VERSION_NAME"
      "ANDROID_KEYSTORE_BASE64"
      "ANDROID_KEYSTORE_PASSWORD"
      "ANDROID_KEY_ALIAS"
      "ANDROID_KEY_PASSWORD"
    )
    if [[ "$skip_upload" != "true" ]]; then
      required_keys+=("PLAY_JSON_KEY_BASE64")
    fi
    ;;
  android_production)
    required_keys=(
      "VITE_API_BASE_URL"
      "ANDROID_PACKAGE_NAME"
      "ANDROID_VERSION_CODE"
      "ANDROID_VERSION_NAME"
      "ANDROID_KEYSTORE_BASE64"
      "ANDROID_KEYSTORE_PASSWORD"
      "ANDROID_KEY_ALIAS"
      "ANDROID_KEY_PASSWORD"
    )
    if [[ "$skip_upload" != "true" ]]; then
      required_keys+=("PLAY_JSON_KEY_BASE64")
    fi
    ;;
  *)
    echo "::error:: Unknown preflight target: $target"
    echo "::error:: Allowed targets: ios_staging, ios_production, android_staging, android_production"
    exit 1
    ;;
esac

missing_keys=()
for key in "${required_keys[@]}"; do
  if [[ -z "${!key:-}" ]]; then
    missing_keys+=("$key")
  fi
done

if [[ ${#missing_keys[@]} -gt 0 ]]; then
  env_name="${target##*_}"
  missing_csv=""
  for key in "${missing_keys[@]}"; do
    if [[ -n "$missing_csv" ]]; then
      missing_csv+=", "
    fi
    missing_csv+="$key"
  done
  printf "::error:: Missing required secrets: %s\n" "$missing_csv"
  echo "::error:: Add these keys in GitHub Settings -> Environments -> ${env_name}."
  exit 1
fi

optional_upload_keys=(
  "SENTRY_AUTH_TOKEN"
  "SENTRY_ORG"
  "SENTRY_PROJECT"
)
missing_optional_upload=()
for key in "${optional_upload_keys[@]}"; do
  if [[ -z "${!key:-}" ]]; then
    missing_optional_upload+=("$key")
  fi
done

if [[ ${#missing_optional_upload[@]} -gt 0 ]]; then
  missing_optional_csv=""
  for key in "${missing_optional_upload[@]}"; do
    if [[ -n "$missing_optional_csv" ]]; then
      missing_optional_csv+=", "
    fi
    missing_optional_csv+="$key"
  done
  echo "::notice:: Optional Sentry sourcemap upload is skipped (missing: ${missing_optional_csv})."
else
  echo "::notice:: Optional Sentry sourcemap upload is enabled for this run."
fi

if [[ -z "${VITE_SENTRY_DSN:-}" ]]; then
  echo "::notice:: Optional Sentry runtime capture is disabled (missing: VITE_SENTRY_DSN)."
fi

echo "Preflight passed for ${target}."
