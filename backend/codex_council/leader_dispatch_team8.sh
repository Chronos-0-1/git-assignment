#!/usr/bin/env bash
set -euo pipefail

CODEX_BIN="/Applications/Codex.app/Contents/Resources/codex"
ROOT="/Users/ijunseo/Downloads/Arte Codex/backend"
LEADER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex0"
PLANNER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex1"
IMPLEMENTER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex2"
REVIEWER_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex3"
FRONTEND_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex4"
DATA_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex5"
SECURITY_DIR="/Users/ijunseo/Downloads/ArteCodex_backend_codex6"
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
  bash codex_council/leader_dispatch_team8.sh [--dry-run] [--no-autostash] [--no-notify-mac] [--notify-bell] [--notify-webhook <url>] "<goal>"

Examples:
  bash codex_council/leader_dispatch_team8.sh "작업 분해 + 원형 진행률 + 코멘트/팀구성원 기능"
  bash codex_council/leader_dispatch_team8.sh --dry-run "새 기능 점검"

Behavior:
  - 8인 체계: Planner -> Implementer -> Frontend -> Data -> Security -> Reviewer -> Release -> Leader
  - 각 역할은 codex exec 비대화 모드 자동 실행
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
    title="Orbit Team8: Completed"
    message="RUN ${RUN_ID:-unknown} completed"
  else
    title="Orbit Team8: Failed"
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

ROLE_ORDER=(planner implementer frontend data security reviewer release leader)

role_dir() {
  case "$1" in
    leader) echo "$LEADER_DIR" ;;
    planner) echo "$PLANNER_DIR" ;;
    implementer) echo "$IMPLEMENTER_DIR" ;;
    frontend) echo "$FRONTEND_DIR" ;;
    data) echo "$DATA_DIR" ;;
    security) echo "$SECURITY_DIR" ;;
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
    frontend) echo "codex/frontend" ;;
    data) echo "codex/data" ;;
    security) echo "codex/security" ;;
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
    frontend) BEFORE_FRONTEND="$sha" ;;
    data) BEFORE_DATA="$sha" ;;
    security) BEFORE_SECURITY="$sha" ;;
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
    frontend) echo "${BEFORE_FRONTEND:-}" ;;
    data) echo "${BEFORE_DATA:-}" ;;
    security) echo "${BEFORE_SECURITY:-}" ;;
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
RUN_ID="team8_${timestamp}"
RUN_DIR="$ROOT/codex_council/runs/$RUN_ID"
LOCK_DIR="$ROOT/codex_council/.dispatch_team8.lock"

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  err "Another team8 run is already in progress. lock=$LOCK_DIR"
fi

mkdir -p "$RUN_DIR"
meta_file="$RUN_DIR/meta.txt"

on_exit() {
  local rc=$?
  rm -rf "$LOCK_DIR" >/dev/null 2>&1 || true
  if [[ $rc -eq 0 ]]; then
    notify_dispatch "success"
  else
    notify_dispatch "failed"
  fi
}
trap on_exit EXIT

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
      local stash_msg="team8-autostash-${RUN_ID}-${role}"
      log "$role: dirty worktree detected, stashing as '$stash_msg'"
      git -C "$dir" stash push -u -m "$stash_msg" >/dev/null
      echo "$role: $stash_msg" >> "$RUN_DIR/autostash.txt"
    else
      err "$role worktree is dirty: $dir"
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

작업:
1) codex_council/planner.md에 실행계획(우선순위/수용기준/테스트/리스크/롤백) 작성
2) codex_council/planner.md만 커밋(push 금지)
3) 마지막 줄: Codex2는 git show codex/planner:codex_council/planner.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/implementer.prompt.txt" <<PROMPT
너는 Codex2(Implementer/Backend)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner.md를 읽고 백엔드/도메인 중심 구현
2) codex_council/implementer.md 기록
3) 코드 + implementer.md 커밋(push 금지)
4) 마지막 줄: Codex4는 git show codex/implementer:codex_council/implementer.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/frontend.prompt.txt" <<PROMPT
너는 Codex4(Frontend)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner.md + implementer.md를 읽고 프론트 구현
2) codex_council/frontend.md 기록
3) 코드 + frontend.md 커밋(push 금지)
4) 마지막 줄: Codex5는 git show codex/frontend:codex_council/frontend.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/data.prompt.txt" <<PROMPT
너는 Codex5(Data)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner/implementer/frontend 문서를 읽고 데이터/API 정합성 개선
2) codex_council/data.md 기록
3) 코드 + data.md 커밋(push 금지)
4) 마지막 줄: Codex6는 git show codex/data:codex_council/data.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/security.prompt.txt" <<PROMPT
너는 Codex6(Security)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner/implementer/frontend/data 문서를 읽고 보안/권한/입력검증 점검
2) 필요 시 최소 패치 적용
3) codex_council/security.md 기록 + 커밋(push 금지)
4) 마지막 줄: Codex3는 git show codex/security:codex_council/security.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/reviewer.prompt.txt" <<PROMPT
너는 Codex3(Reviewer/QA)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) implementer/frontend/data/security 문서를 읽고 리뷰
2) codex/reviewer..각 구현 브랜치 diff를 근거로 P0~P3 작성
3) 코드/테스트/설정 파일은 절대 수정하지 말고, codex_council/reviewer.md만 수정/커밋(push 금지)
4) 마지막 줄: Codex7는 git show codex/reviewer:codex_council/reviewer.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/release.prompt.txt" <<PROMPT
너는 Codex7(Release)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner/implementer/frontend/data/security/reviewer 문서 확인
2) codex_council/release.md에 GO/NO-GO + 릴리즈 체크리스트 작성
3) 문서에 - Status: GO 또는 - Status: NO-GO 를 명시
4) codex_council/release.md 커밋(push 금지)
5) 마지막 줄: Codex0는 git show codex/release:codex_council/release.md 를 읽어라
PROMPT

  cat > "$RUN_DIR/leader.prompt.txt" <<PROMPT
너는 Codex0(Leader)다. 질문하지 말고 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner/implementer/frontend/data/security/reviewer/release 문서 모두 확인
2) release 문서가 NO-GO면 Decision은 반드시 REWORK로 기록
3) codex_council/decision.md에 ACCEPT/REWORK 및 근거 기록
4) codex_council/decision.md 커밋(push 금지)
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

log "Team8 cycle completed: $RUN_ID"
log "Run logs: $RUN_DIR"
for role in "${ROLE_ORDER[@]}"; do
  log "- $role result: $RUN_DIR/${role}.last.txt"
done
