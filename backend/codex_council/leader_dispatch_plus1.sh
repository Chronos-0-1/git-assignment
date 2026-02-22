#!/usr/bin/env bash
set -euo pipefail

CODEX_BIN="${CODEX_BIN:-/Applications/Codex.app/Contents/Resources/codex}"
ROOT="${ROOT:-/Users/ijunseo/Downloads/Arte Codex/backend}"
LEADER_DIR="${LEADER_DIR:-/Users/ijunseo/Downloads/ArteCodex_backend_codex0}"
PLANNER_DIR="${PLANNER_DIR:-/Users/ijunseo/Downloads/ArteCodex_backend_codex1}"
IMPLEMENTER_DIR="${IMPLEMENTER_DIR:-/Users/ijunseo/Downloads/ArteCodex_backend_codex2}"
REVIEWER_DIR="${REVIEWER_DIR:-/Users/ijunseo/Downloads/ArteCodex_backend_codex3}"
VALIDATOR_DIR="${VALIDATOR_DIR:-/Users/ijunseo/Downloads/ArteCodex_backend_codex8}"
MODEL_NAME="${LEADER_DISPATCH_MODEL:-gpt-5.3-codex}"
MODEL_EFFORT="${LEADER_DISPATCH_MODEL_EFFORT:-xhigh}"

DRY_RUN=0
AUTOSTASH=1
MAX_REWORK=2
NOTIFY_MAC=1
NOTIFY_BELL=0
WEBHOOK_URL="${LEADER_DISPATCH_WEBHOOK_URL:-}"

usage() {
  cat <<'USAGE'
Usage:
  bash codex_council/leader_dispatch_plus1.sh [--dry-run] [--no-autostash] [--max-rework <1|2>] [--no-notify-mac] [--notify-bell] [--notify-webhook <url>] "<goal>"

Flow:
  1) Planner draft (planner.md)
  2) Reviewer challenge (challenge.md)
  3) Planner revised plan (planner.md)
  4) Implementer implementation (implementer.md)
  5) Validator check (qa.md)
  6) Reviewer code review (reviewer.md)
  7) Implementer rework loop (max 1~2)
  8) Leader decision (decision.md)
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
    title="Orbit Plus1: Completed"
    message="RUN ${RUN_ID:-unknown} completed"
  else
    title="Orbit Plus1: Failed"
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
    --max-rework)
      [[ $# -ge 2 ]] || err "--max-rework requires a number"
      MAX_REWORK="$2"
      shift 2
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

[[ "$MAX_REWORK" =~ ^[12]$ ]] || err "--max-rework must be 1 or 2"
GOAL="$*"
[[ -n "${GOAL// }" ]] || { usage; exit 1; }
[[ -x "$CODEX_BIN" ]] || err "Codex binary not executable: $CODEX_BIN"

role_dir() {
  case "$1" in
    leader) echo "$LEADER_DIR" ;;
    planner) echo "$PLANNER_DIR" ;;
    implementer) echo "$IMPLEMENTER_DIR" ;;
    reviewer) echo "$REVIEWER_DIR" ;;
    validator) echo "$VALIDATOR_DIR" ;;
    *) err "Unknown role: $1" ;;
  esac
}

role_branch() {
  case "$1" in
    leader) echo "codex/leader" ;;
    planner) echo "codex/planner" ;;
    implementer) echo "codex/implementer" ;;
    reviewer) echo "codex/reviewer" ;;
    validator) echo "codex/validator" ;;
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
    validator) BEFORE_VALIDATOR="$sha" ;;
    *) err "Unknown role: $role" ;;
  esac
}

get_before_sha() {
  case "$1" in
    leader) echo "${BEFORE_LEADER:-}" ;;
    planner) echo "${BEFORE_PLANNER:-}" ;;
    implementer) echo "${BEFORE_IMPLEMENTER:-}" ;;
    reviewer) echo "${BEFORE_REVIEWER:-}" ;;
    validator) echo "${BEFORE_VALIDATOR:-}" ;;
    *) err "Unknown role: $1" ;;
  esac
}

timestamp="$(date +%Y%m%d_%H%M%S)"
RUN_ID="plus1_${timestamp}"
RUN_DIR="$ROOT/codex_council/runs/$RUN_ID"
LOCK_DIR="$ROOT/codex_council/.dispatch_plus1.lock"
mkdir -p "$RUN_DIR"
meta_file="$RUN_DIR/meta.txt"

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  err "Another plus1 run is already in progress. lock=$LOCK_DIR"
fi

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
  echo "max_rework=$MAX_REWORK"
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
      git -C "$ROOT" worktree add "$dir" "$branch" >/dev/null
    else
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
      local stash_msg="plus1-autostash-${RUN_ID}-${role}"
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

write_step_prompt() {
  local step="$1"
  local file="$RUN_DIR/${step}.prompt.txt"
  cat > "$file"
}

run_step() {
  local role="$1"
  local step="$2"
  local dir
  dir="$(role_dir "$role")"

  local prompt_file="$RUN_DIR/${step}.prompt.txt"
  local stdout_log="$RUN_DIR/${step}.stdout.log"
  local last_msg="$RUN_DIR/${step}.last.txt"

  log "$step ($role): starting"

  if [[ "$DRY_RUN" -eq 1 ]]; then
    {
      echo "DRY_RUN: skipped codex exec"
      echo "role=$role"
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
    echo "$step.failed=true" >> "$meta_file"
    log "$step ($role): failed"
    tail -n 40 "$stdout_log" || true
    exit 1
  fi

  local before_sha
  local after_sha
  before_sha="$(get_before_sha "$role")"
  after_sha="$(git -C "$dir" rev-parse HEAD)"

  if [[ "$after_sha" == "$before_sha" ]]; then
    err "$step ($role) did not advance commit (before == after == $after_sha)"
  fi

  if [[ -n "$(git -C "$dir" status --porcelain)" ]]; then
    err "$step ($role) left uncommitted changes in $dir"
  fi

  set_before_sha "$role" "$after_sha"
  echo "$step.after=$after_sha" >> "$meta_file"
  log "$step ($role): done ($after_sha)"
}

gate_from_branch_file() {
  local branch="$1"
  local file="$2"
  local gate
  gate="$(git -C "$ROOT" show "$branch:$file" 2>/dev/null | sed -n 's/^Gate:[[:space:]]*//p' | head -n 1 | tr '[:lower:]' '[:upper:]' | tr -d '\r')"
  case "$gate" in
    PASS|REWORK) echo "$gate" ;;
    *) echo "REWORK" ;;
  esac
}

for role in leader planner implementer reviewer validator; do
  ensure_worktree "$role"
done

write_step_prompt planner_draft <<PROMPT
너는 Codex1(Planner)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) codex_council/planner.md에 초안 계획 작성(우선순위/수용기준/테스트/리스크/롤백)
2) codex_council/planner.md만 커밋(push 금지)
3) 마지막 줄: Codex3는 git show codex/planner:codex_council/planner.md 를 읽어 challenge.md를 작성하라
PROMPT

write_step_prompt reviewer_challenge <<PROMPT
너는 Codex3(Reviewer)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) git show codex/planner:codex_council/planner.md 를 읽고 사전 반박/리스크를 codex_council/challenge.md에 작성
2) codex_council/challenge.md만 커밋(push 금지)
3) 반드시 Gate: PASS 또는 Gate: REWORK 라인을 작성
4) 마지막 줄: Codex1는 git show codex/reviewer:codex_council/challenge.md 를 읽어 planner.md를 갱신하라
PROMPT

write_step_prompt planner_refine <<PROMPT
너는 Codex1(Planner)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) git show codex/reviewer:codex_council/challenge.md 를 읽고 planner.md를 반영 갱신
2) codex_council/planner.md만 커밋(push 금지)
3) 마지막 줄: Codex2는 git show codex/planner:codex_council/planner.md 를 읽어 구현하라
PROMPT

write_step_prompt implementer_initial <<PROMPT
너는 Codex2(Implementer)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner.md + challenge.md를 읽고 구현
2) codex_council/implementer.md 작성
3) 코드 + codex_council/implementer.md 커밋(push 금지)
4) 마지막 줄: Codex8는 git show codex/implementer:codex_council/implementer.md 를 읽어 검증하라
PROMPT

run_step planner planner_draft
run_step reviewer reviewer_challenge
run_step planner planner_refine
run_step implementer implementer_initial

rework_count=0
gate_pass=0
while true; do
  write_step_prompt validator_check <<PROMPT
너는 Codex8(Validator)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) git show codex/implementer:codex_council/implementer.md 를 읽는다.
2) 기능/회귀/테스트 검증을 수행하고 codex_council/qa.md 작성
3) codex_council/qa.md만 커밋(push 금지)
4) 반드시 Gate: PASS 또는 Gate: REWORK 라인을 작성
5) 마지막 줄: Codex3는 git show codex/validator:codex_council/qa.md 를 읽어 최종 리뷰하라
PROMPT

  run_step validator validator_check

  write_step_prompt reviewer_review <<PROMPT
너는 Codex3(Reviewer)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) git show codex/implementer:codex_council/implementer.md 를 읽는다.
2) git show codex/validator:codex_council/qa.md 를 읽는다.
3) 코드리뷰 결과를 codex_council/reviewer.md에 기록하고 커밋(push 금지)
4) 반드시 Gate: PASS 또는 Gate: REWORK 라인을 작성
5) 마지막 줄: Codex2는 reviewer/qa 지적사항을 반영하라
PROMPT

  run_step reviewer reviewer_review

  qa_gate="$(gate_from_branch_file codex/validator codex_council/qa.md)"
  rv_gate="$(gate_from_branch_file codex/reviewer codex_council/reviewer.md)"
  echo "loop.${rework_count}.qa_gate=$qa_gate" >> "$meta_file"
  echo "loop.${rework_count}.reviewer_gate=$rv_gate" >> "$meta_file"

  if [[ "$qa_gate" == "PASS" && "$rv_gate" == "PASS" ]]; then
    gate_pass=1
    break
  fi

  if (( rework_count >= MAX_REWORK )); then
    break
  fi

  rework_count=$((rework_count + 1))
  write_step_prompt implementer_rework_${rework_count} <<PROMPT
너는 Codex2(Implementer)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL
Rework Round: $rework_count/$MAX_REWORK

작업:
1) git show codex/reviewer:codex_council/reviewer.md 를 읽는다.
2) git show codex/validator:codex_council/qa.md 를 읽는다.
3) 지적사항 반영 후 코드 + codex_council/implementer.md 업데이트 커밋(push 금지)
4) 마지막 줄: Codex8는 최신 구현을 재검증하라
PROMPT

  run_step implementer "implementer_rework_${rework_count}"
done

echo "gate_pass=$gate_pass" >> "$meta_file"
echo "rework_count=$rework_count" >> "$meta_file"

write_step_prompt leader_decision <<PROMPT
너는 Codex0(Leader)다. 질문하지 말고 가정을 세워 끝까지 진행해라.
RUN_ID: $RUN_ID
목표: $GOAL

작업:
1) planner/challenge/implementer/qa/reviewer 문서를 읽고 최종 판단한다.
2) codex_council/decision.md를 갱신한다.
3) Gate PASS면 ACCEPT, 아니면 REWORK로 기록한다.
4) codex_council/decision.md만 커밋(push 금지)
PROMPT

run_step leader leader_decision

{
  echo "finished_at=$(date '+%Y-%m-%d %H:%M:%S %z')"
  echo "gate_pass=$gate_pass"
  echo "rework_count=$rework_count"
  for role in leader planner implementer reviewer validator; do
    local_dir="$(role_dir "$role")"
    echo "$role.final=$(git -C "$local_dir" rev-parse --short HEAD)"
  done
} >> "$meta_file"

log "Plus1 cycle completed: $RUN_ID"
log "Run logs: $RUN_DIR"
