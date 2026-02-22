#!/usr/bin/env bash
set -euo pipefail

# Default behavior: run Team5 (Leader/Planner/Implementer/Reviewer/Release).
# Optional: route to other runners with an explicit mode flag.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
case "${1:-}" in
  --team8)
    shift
    exec bash "$SCRIPT_DIR/leader_dispatch_team8.sh" "$@"
    ;;
  --plus1)
    shift
    exec bash "$SCRIPT_DIR/leader_dispatch_plus1.sh" "$@"
    ;;
esac

CODEX_BIN="/Applications/Codex.app/Contents/Resources/codex"
ROOT="/Users/ijunseo/Downloads/Arte Codex/backend"
LEADER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex0"
PLANNER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex1"
IMPLEMENTER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex2"
REVIEWER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex3"
RELEASE_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex7"
MODEL_NAME="${LEADER_DISPATCH_MODEL:-gpt-5.3-codex}"
MODEL_EFFORT="${LEADER_DISPATCH_MODEL_EFFORT:-xhigh}"

DRY_RUN=0
AUTOSTASH=1
NOTIFY_MAC=1
NOTIFY_BELL=0
WEBHOOK_URL="${LEADER_DISPATCH_WEBHOOK_URL:-}"

usage() {
  cat <<'USAGE'
Usage:
  bash codex_council/leader_dispatch.sh [--dry-run] [--no-autostash] [--no-notify-mac] [--notify-bell] [--notify-webhook <url>] "<goal>"
  bash codex_council/leader_dispatch.sh --team8 "<goal>"
  bash codex_council/leader_dispatch.sh --plus1 "<goal>"

Examples:
  bash codex_council/leader_dispatch.sh "사용자 의견/댓글/좋아요 기능 구현"
  bash codex_council/leader_dispatch.sh --dry-run "조직도 UI 안정화"

Behavior:
  - 기본: Team5(Planner -> Implementer -> Reviewer/QA -> Release -> Leader) 자동 실행
  - 각 역할은 codex exec 비대화 모드로 실행
  - 실행 로그는 codex_council/runs/<run_id>/ 아래 저장
  - 완료/실패 시 macOS 알림 전송(기본 on)
USAGE
}

log() {
  printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"
}

err() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

notify_dispatch() {
  local status="$1"
  local title
  local message

  if [[ "$status" == "success" ]]; then
    title="Orbit Council: Completed"
    message="RUN ${RUN_ID:-unknown} completed"
  else
    title="Orbit Council: Failed"
    message="RUN ${RUN_ID:-unknown} failed (check logs)"
  fi

  if [[ "$NOTIFY_MAC" -eq 1 ]] && command -v osascript >/dev/null 2>&1; then
    osascript -e "display notification \"$message\" with title \"$title\"" >/dev/null 2>&1 || true
  fi

  if [[ "$NOTIFY_BELL" -eq 1 ]]; then
    printf '\a' || true
  fi

  if [[ -n "$WEBHOOK_URL" ]] && command -v curl >/dev/null 2>&1; then
    curl -sS -X POST -H "Content-Type: application/json" \
      -d "{\"text\":\"[$status] $message\"}" \
      "$WEBHOOK_URL" >/dev/null 2>&1 || true
  fi
}

on_exit() {
  local rc=$?
  if [[ $rc -eq 0 ]]; then
    notify_dispatch "success"
  else
    notify_dispatch "failed"
  fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    --no-autostash)
      AUTOSTASH=0
      shift
      ;;
    --no-notify-mac)
      NOTIFY_MAC=0
      shift
      ;;
    --notify-bell)
      NOTIFY_BELL=1
      shift
      ;;
    --notify-webhook)
      [[ $# -ge 2 ]] || err "--notify-webhook requires a URL"
      WEBHOOK_URL="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      break
      ;;
  esac
done

GOAL="$*"
[[ -n "${GOAL// }" ]] || { usage; exit 1; }

[[ -x "$CODEX_BIN" ]] || err "Codex binary not executable: $CODEX_BIN"

ROLE_ORDER=(planner implementer reviewer release leader)

role_dir() {
  case "$1" in
    leader) echo "$LEADER_DIR" ;;
    planner) echo "$PLANNER_DIR" ;;
    implementer) echo "$IMPLEMENTER_DIR" ;;
    reviewer) echo "$REVIEWER_DIR" ;;
    release) echo "$RELEASE_DIR" ;;
    *) err "Unknown role: $1" ;;
  esac
}

role_branch() {
  case "$1" in
    leader) echo "codex/leader" ;;
    planner) echo "codex/planner" ;;
    implementer) echo "codex/implementer" ;;
    reviewer) echo "codex/reviewer" ;;
    release) echo "codex/release" ;;
    *) err "Unknown role: $1" ;;
  esac
}

set_before_sha() {
  local role="$1"
  local sha="$2"
  case "$role" in
    leader) BEFORE_LEADER="$sha" ;;
    planner) BEFORE_PLANNER="$sha" ;;
    implementer) BEFORE_IMPLEMENTER="$sha" ;;
    reviewer) BEFORE_REVIEWER="$sha" ;;
    release) BEFORE_RELEASE="$sha" ;;
    *) err "Unknown role: $role" ;;
  esac
}

get_before_sha() {
  case "$1" in
    leader) echo "${BEFORE_LEADER:-}" ;;
    planner) echo "${BEFORE_PLANNER:-}" ;;
    implementer) echo "${BEFORE_IMPLEMENTER:-}" ;;
    reviewer) echo "${BEFORE_REVIEWER:-}" ;;
    release) echo "${BEFORE_RELEASE:-}" ;;
    *) err "Unknown role: $1" ;;
  esac
}

extract_release_status() {
  local text upper
  if ! text="$(git -C "$ROOT" show codex/release:codex_council/release.md 2>/dev/null)"; then
    echo "UNKNOWN"
    return
  fi
  upper="$(printf '%s\n' "$text" | tr '[:lower:]' '[:upper:]')"
  if printf '%s\n' "$upper" | grep -q 'NO-GO'; then
    echo "NO-GO"
    return
  fi
  if printf '%s\n' "$upper" | grep -Eq '(^|[^A-Z-])GO([^A-Z-]|$)'; then
    echo "GO"
    return
  fi
  echo "UNKNOWN"
}

extract_leader_decision() {
  local text line upper
  if ! text="$(git -C "$ROOT" show codex/leader:codex_council/decision.md 2>/dev/null)"; then
    echo "UNKNOWN"
    return
  fi
  line="$(
    printf '%s\n' "$text" | awk '
      /^## Decision/ { in_block=1; next }
      /^## / { if (in_block) exit }
      in_block && NF { print; exit }
    '
  )"
  upper="$(printf '%s' "$line" | tr '[:lower:]' '[:upper:]')"
  if [[ "$upper" == *"ACCEPT"* ]]; then
    echo "ACCEPT"
    return
  fi
  if [[ "$upper" == *"REWORK"* || "$upper" == *"REJECT"* || "$upper" == *"NO-GO"* ]]; then
    echo "REWORK"
    return
  fi
  echo "UNKNOWN"
}

validate_release_leader_alignment() {
  local release_status leader_decision
  release_status="$(extract_release_status)"
  leader_decision="$(extract_leader_decision)"
  echo "release.status=$release_status" >> "$meta_file"
  echo "leader.decision=$leader_decision" >> "$meta_file"

  if [[ "$release_status" == "NO-GO" && "$leader_decision" == "ACCEPT" ]]; then
    echo "consistency.error=release_no_go_leader_accept" >> "$meta_file"
    err "Decision mismatch: release=NO-GO but leader=ACCEPT. Leader decision must be REWORK."
  fi
}

timestamp="$(date +%Y%m%d_%H%M%S)"
RUN_ID="cycle_${timestamp}"
RUN_DIR="$ROOT/codex_council/runs/$RUN_ID"
mkdir -p "$RUN_DIR"

meta_file="$RUN_DIR/meta.txt"
{
  echo "run_id=$RUN_ID"
  echo "goal=$GOAL"
  echo "started_at=$(date '+%Y-%m-%d %H:%M:%S %z')"
  echo "model_name=$MODEL_NAME"
  echo "model_effort=$MODEL_EFFORT"
  echo "dry_run=$DRY_RUN"
  echo "autostash=$AUTOSTASH"
  echo "notify_mac=$NOTIFY_MAC"
  echo "notify_bell=$NOTIFY_BELL"
  echo "notify_webhook_set=$([[ -n "$WEBHOOK_URL" ]] && echo yes || echo no)"
} > "$meta_file"
trap on_exit EXIT

ensure_worktree() {
  local role="$1"
  local dir
  local branch
  dir="$(role_dir "$role")"
  branch="$(role_branch "$role")"

  if [[ ! -d "$dir" ]]; then
    if git -C "$ROOT" show-ref --verify --quiet "refs/heads/$branch"; then
      log "$role: creating worktree $dir from existing $branch"
      git -C "$ROOT" worktree add "$dir" "$branch" >/dev/null
    else
      log "$role: creating branch+worktree $branch at $dir"
      git -C "$ROOT" worktree add "$dir" -b "$branch" main >/dev/null
    fi
    git -C "$dir" config core.hooksPath .githooks || true
  fi
  git -C "$dir" rev-parse --is-inside-work-tree >/dev/null 2>&1 || err "$dir is not a git worktree"

  local current_branch
  current_branch="$(git -C "$dir" rev-parse --abbrev-ref HEAD)"
  if [[ "$current_branch" != "$branch" ]]; then
    log "$role: switching branch $current_branch -> $branch"
    git -C "$dir" switch "$branch" >/dev/null
  fi

  if [[ -n "$(git -C "$dir" status --porcelain)" ]]; then
    if [[ "$DRY_RUN" -eq 1 ]]; then
      log "$role: dirty worktree detected (dry-run, no stash)"
    elif [[ "$AUTOSTASH" -eq 1 ]]; then
      local stash_msg="council-autostash-${RUN_ID}-${role}"
      log "$role: dirty worktree detected, stashing as '$stash_msg'"
      git -C "$dir" stash push -u -m "$stash_msg" >/dev/null
      echo "$role: $stash_msg" >> "$RUN_DIR/autostash.txt"
    else
      err "$role worktree is dirty: $dir (use --no-autostash off or clean manually)"
    fi
  fi

  local before_sha
  before_sha="$(git -C "$dir" rev-parse HEAD)"
  set_before_sha "$role" "$before_sha"
  echo "$role.before=$before_sha" >> "$meta_file"
}

write_prompt_files() {
  cat > "$RUN_DIR/planner.prompt.txt" <<PROMPT
너는 Codex1(Planner)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

규칙:
- 코드 파일 수정 금지. codex_council/planner.md만 수정/커밋.
- 중간에 사용자 의견을 묻지 말고 완료 보고만 하라.

작업:
1) git show codex/leader:codex_council/decision.md 를 확인한다.
2) 목표 달성을 위한 실행 계획(우선순위, API/UI, 테스트, 리스크, 롤백)을 codex_council/planner.md에 작성한다.
3) git add codex_council/planner.md && git commit (push 금지).
4) 마지막 줄에 정확히: Codex2는 git show codex/planner:codex_council/planner.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/implementer.prompt.txt" <<PROMPT
너는 Codex2(Implementer)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

규칙:
- 반드시 git show codex/planner:codex_council/planner.md 를 먼저 읽고 구현한다.
- 코드는 실제로 수정하고, 실행 가능한 검증은 직접 수행한다.
- codex_council/implementer.md에 변경 파일/검증 결과/오픈 리스크를 반드시 기록한다.
- 중간에 사용자 의견을 묻지 말고 완료 보고만 하라.

작업:
1) 계획 문서 기반으로 기능 구현.
2) 테스트/검증 실행.
3) 구현 코드 + codex_council/implementer.md 함께 커밋 (push 금지).
4) 마지막 줄에 정확히: Codex3는 git show codex/implementer:codex_council/implementer.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/reviewer.prompt.txt" <<PROMPT
너는 Codex3(Reviewer/QA)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

규칙:
- 반드시 git show codex/implementer:codex_council/implementer.md 를 먼저 읽는다.
- codex/reviewer..codex/implementer diff 기준으로 리뷰한다.
- 버그/회귀/보안/테스트누락을 P0~P3로 정리한다.
- codex_council/reviewer.md만 수정/커밋한다.
- 중간에 사용자 의견을 묻지 말고 완료 보고만 하라.

작업:
1) 리뷰 결과를 codex_council/reviewer.md에 작성.
2) git add codex_council/reviewer.md && git commit (push 금지).
3) 마지막 줄에 정확히: Codex7는 git show codex/reviewer:codex_council/reviewer.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/release.prompt.txt" <<PROMPT
너는 Codex7(Release)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

규칙:
- planner/implementer/reviewer 문서를 모두 확인한다.
- codex_council/release.md만 수정/커밋한다.
- 중간에 사용자 의견을 묻지 말고 완료 보고만 하라.

작업:
1) GO/NO-GO 판정과 릴리즈 체크리스트를 codex_council/release.md에 기록.
2) 문서에 - Status: GO 또는 - Status: NO-GO 를 명시한다.
3) git add codex_council/release.md && git commit (push 금지).
4) 마지막 줄에 정확히: Codex0는 git show codex/release:codex_council/release.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/leader.prompt.txt" <<PROMPT
너는 Codex0(Leader/Orchestrator)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

규칙:
- 소통은 git commit + codex_council 문서만 사용한다.
- codex_council/decision.md만 수정/커밋한다.
- release 문서가 NO-GO면 Decision은 반드시 REWORK로 기록한다.
- 중간에 사용자 의견을 묻지 말고 완료 보고만 하라.

작업:
1) git show codex/planner:codex_council/planner.md 를 읽는다.
2) git show codex/implementer:codex_council/implementer.md 를 읽는다.
3) git show codex/reviewer:codex_council/reviewer.md 를 읽는다.
4) git show codex/release:codex_council/release.md 를 읽는다.
5) codex_council/decision.md에 아래를 채운다.
   - Cycle ID: $RUN_ID
   - Date: 오늘 날짜
   - Goal: $GOAL
   - Inputs Read: planner/implementer/reviewer/release 커밋 해시
   - Decision: ACCEPT 또는 REWORK
   - Summary/Accepted Changes/Rework Tasks/Next Cycle Focus
6) git add codex_council/decision.md && git commit (push 금지).
PROMPT
}

run_role() {
  local role="$1"
  local dir
  dir="$(role_dir "$role")"
  local prompt_file="$RUN_DIR/${role}.prompt.txt"
  local stdout_log="$RUN_DIR/${role}.stdout.log"
  local last_msg="$RUN_DIR/${role}.last.txt"

  log "$role: starting"

  if [[ "$DRY_RUN" -eq 1 ]]; then
    {
      echo "DRY_RUN: skipped codex exec"
      echo "dir=$dir"
      echo "prompt_file=$prompt_file"
    } > "$stdout_log"
    echo "DRY_RUN" > "$last_msg"
    return
  fi

  if ! "$CODEX_BIN" exec \
    --dangerously-bypass-approvals-and-sandbox \
    -m "$MODEL_NAME" \
    -c "model_reasoning_effort=\"$MODEL_EFFORT\"" \
    -C "$dir" \
    -o "$last_msg" \
    - < "$prompt_file" 2>&1 | tee "$stdout_log"; then
    echo "$role.failed=true" >> "$meta_file"
    log "$role: failed (see $stdout_log)"
    tail -n 40 "$stdout_log" || true
    exit 1
  fi

  local after_sha
  after_sha="$(git -C "$dir" rev-parse HEAD)"
  echo "$role.after=$after_sha" >> "$meta_file"

  if [[ "$after_sha" == "$(get_before_sha "$role")" ]]; then
    err "$role did not advance commit (before == after == $after_sha). log: $stdout_log"
  fi

  if [[ -n "$(git -C "$dir" status --porcelain)" ]]; then
    err "$role left uncommitted changes in $dir"
  fi

  log "$role: done ($after_sha)"
}

for role in "${ROLE_ORDER[@]}"; do
  ensure_worktree "$role"
done

write_prompt_files

for role in "${ROLE_ORDER[@]}"; do
  run_role "$role"
done

validate_release_leader_alignment

{
  echo "finished_at=$(date '+%Y-%m-%d %H:%M:%S %z')"
  for role in "${ROLE_ORDER[@]}"; do
    local_dir="$(role_dir "$role")"
    echo "$role.final=$(git -C "$local_dir" rev-parse --short HEAD)"
  done
} >> "$meta_file"

log "Cycle completed: $RUN_ID"
log "Run logs: $RUN_DIR"
for role in "${ROLE_ORDER[@]}"; do
  log "- $role result: $RUN_DIR/${role}.last.txt"
done
