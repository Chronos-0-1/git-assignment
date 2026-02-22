#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

ok() {
  echo "[OK]   $1"
}

warn() {
  echo "[WARN] $1"
}

todo() {
  echo "[TODO] $1"
}

check_cmd() {
  local cmd="$1"
  local label="$2"
  if command -v "$cmd" >/dev/null 2>&1; then
    ok "$label found ($cmd)"
  else
    warn "$label missing ($cmd)"
  fi
}

echo "Mobile release doctor"
echo "Project root: $ROOT_DIR"
echo ""

check_cmd node "Node.js"
check_cmd npm "npm"
check_cmd ruby "Ruby"
check_cmd bundle "Bundler"
check_cmd java "Java"
check_cmd keytool "keytool (JDK)"

if command -v bundle >/dev/null 2>&1; then
  if (cd "$ROOT_DIR" && bundle exec fastlane --version >/dev/null 2>&1); then
    ok "Fastlane is runnable via bundle exec"
  else
    warn "Fastlane is not runnable via bundle exec (run: bundle install)"
  fi
else
  warn "Skipped fastlane runtime check: bundler not available"
fi

if [[ -f "$ROOT_DIR/capacitor.config.ts" ]]; then
  ok "capacitor.config.ts found"
else
  warn "capacitor.config.ts missing"
fi

if [[ -d "$ROOT_DIR/ios" ]]; then
  ok "ios/ directory found"
else
  todo "ios/ directory missing. Run: npx cap add ios"
fi

if [[ -d "$ROOT_DIR/android" ]]; then
  ok "android/ directory found"
else
  todo "android/ directory missing. Run: npx cap add android"
fi

if [[ -f "$ROOT_DIR/.env.mobile.local" ]]; then
  ok ".env.mobile.local found (local secret file)"
else
  todo ".env.mobile.local missing. Copy .env.mobile.example and fill required keys."
fi

if [[ -f "$ROOT_DIR/scripts/ci/preflight-secrets.sh" ]]; then
  ok "CI preflight script exists"
else
  warn "scripts/ci/preflight-secrets.sh missing"
fi

if [[ -d "$ROOT_DIR/fastlane/tmp" ]]; then
  ok "fastlane/tmp directory exists"
else
  todo "fastlane/tmp directory missing (create for temporary decoded files)"
fi

if command -v git >/dev/null 2>&1 && git -C "$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  branch="$(git -C "$ROOT_DIR" rev-parse --abbrev-ref HEAD)"
  short_sha="$(git -C "$ROOT_DIR" rev-parse --short HEAD)"
  ok "Git branch: $branch (HEAD $short_sha)"
else
  warn "Git repository info unavailable in this directory."
fi

echo ""
echo "Next actions:"
echo "- Read docs/mobile-first-setup.md and complete all checkbox steps."
echo "- Validate secrets before release:"
echo "  bash scripts/mobile/validate_base64_json.sh PLAY_JSON_KEY_BASE64"
echo "  bash scripts/mobile/validate_base64_keystore.sh"
echo "- Run build-only first: SKIP_UPLOAD=1 bundle exec fastlane ios ios_staging_beta"
echo "- Then run real upload with SKIP_UPLOAD unset."
