#!/usr/bin/env bash
set -euo pipefail

ROOT="${ROOT:-/Users/ijunseo/Downloads/Arte Codex/backend}"
LOGFILE="${LOGFILE:-$ROOT/codex_council/dispatch.nohup.log}"
INTERVAL=2
ONCE=0
NO_CLEAR=0
STEP_TAIL_LINES=12
STEP_ROWS=""
STEP_LABELS=""
STEP_TOTAL=0

usage() {
  cat <<'USAGE'
Usage:
  bash codex_council/dispatch_live.sh [--interval <sec>] [--log <path>] [--tail <lines>] [--once] [--no-clear]

Examples:
  bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/dispatch_live.sh
  bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/dispatch_live.sh --interval 1
  bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/dispatch_live.sh --once
  bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/dispatch_live.sh --tail 20

Shows:
  - dispatch process status (RUNNING/IDLE)
  - active runner mode (team5/team8/plus1)
  - current run id + progress
  - current step guess + recent events
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --interval)
      [[ $# -ge 2 ]] || { echo "ERROR: --interval requires a number" >&2; exit 1; }
      INTERVAL="$2"
      shift 2
      ;;
    --log)
      [[ $# -ge 2 ]] || { echo "ERROR: --log requires a path" >&2; exit 1; }
      LOGFILE="$2"
      shift 2
      ;;
    --tail)
      [[ $# -ge 2 ]] || { echo "ERROR: --tail requires a number" >&2; exit 1; }
      STEP_TAIL_LINES="$2"
      shift 2
      ;;
    --once)
      ONCE=1
      shift
      ;;
    --no-clear)
      NO_CLEAR=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: unknown arg: $1" >&2
      usage
      exit 1
      ;;
  esac
done

[[ "$STEP_TAIL_LINES" =~ ^[0-9]+$ ]] || { echo "ERROR: --tail must be numeric" >&2; exit 1; }

bar() {
  local percent="$1"
  local width=28
  local filled=$(( percent * width / 100 ))
  local out="["
  local i=0
  while [[ $i -lt $width ]]; do
    if [[ $i -lt $filled ]]; then
      out="${out}#"
    else
      out="${out}-"
    fi
    i=$((i + 1))
  done
  out="${out}]"
  printf "%s" "$out"
}

mode_from() {
  local proc_text="$1"
  local run_id="$2"
  if [[ "$proc_text" == *"leader_dispatch_plus1.sh"* ]]; then
    echo "plus1"
    return
  fi
  if [[ "$proc_text" == *"leader_dispatch_team8.sh"* ]]; then
    echo "team8"
    return
  fi
  if [[ "$proc_text" == *"leader_dispatch.sh"* ]]; then
    echo "team5"
    return
  fi

  case "$run_id" in
    plus1_*) echo "plus1" ;;
    team8_*) echo "team8" ;;
    cycle_*) echo "team5" ;;
    *) echo "unknown" ;;
  esac
}

prefix_for_mode() {
  case "$1" in
    team5|basic) echo "cycle_" ;;
    team8) echo "team8_" ;;
    plus1) echo "plus1_" ;;
    *) echo "" ;;
  esac
}

latest_run_any() {
  ls -1dt "$ROOT"/codex_council/runs/* 2>/dev/null | head -n 1 || true
}

latest_run_unfinished_for_mode() {
  local mode="$1"
  local prefix
  prefix="$(prefix_for_mode "$mode")"
  [[ -n "$prefix" ]] || return 0

  local d=""
  for d in $(ls -1dt "$ROOT"/codex_council/runs/"${prefix}"* 2>/dev/null || true); do
    if [[ -f "$d/meta.txt" ]] && ! grep -q '^finished_at=' "$d/meta.txt"; then
      echo "$d"
      return 0
    fi
  done
  return 0
}

latest_run_for_mode() {
  local mode="$1"
  local prefix
  prefix="$(prefix_for_mode "$mode")"
  [[ -n "$prefix" ]] || return 0
  ls -1dt "$ROOT"/codex_council/runs/"${prefix}"* 2>/dev/null | head -n 1 || true
}

steps_for_mode() {
  local mode="$1"
  local max_rework="$2"
  STEP_LABELS=""
  STEP_ROWS=""

  case "$mode" in
    team5)
      STEP_ROWS=$'planner|planner\nimplementer|implementer\nreviewer|reviewer\nrelease|release\nleader|leader'
      ;;
    basic)
      STEP_ROWS=$'planner|planner\nimplementer|implementer\nreviewer|reviewer\nleader|leader'
      ;;
    team8)
      STEP_ROWS=$'planner|planner\nimplementer|implementer\nfrontend|frontend\ndata|data\nsecurity|security\nreviewer|reviewer\nrelease|release\nleader|leader'
      ;;
    plus1)
      STEP_ROWS=$'planner_draft|planner\nreviewer_challenge|reviewer\nplanner_refine|planner\nimplementer_initial|implementer\nvalidator_check|validator\nreviewer_review|reviewer'
      local i=1
      while [[ $i -le $max_rework ]]; do
        STEP_ROWS="${STEP_ROWS}"$'\n'"implementer_rework_${i}|implementer"$'\n'"validator_check|validator"$'\n'"reviewer_review|reviewer"
        i=$((i + 1))
      done
      STEP_ROWS="${STEP_ROWS}"$'\n'"leader_decision|leader"
      ;;
    *)
      STEP_ROWS=""
      ;;
  esac

  STEP_LABELS="$(printf '%s\n' "$STEP_ROWS" | awk -F'|' 'NF>=2{print $1}')"
  STEP_TOTAL="$(printf '%s\n' "$STEP_LABELS" | sed '/^$/d' | wc -l | tr -d ' ')"
}

roles_for_mode() {
  local mode="$1"
  case "$mode" in
    team5) echo $'planner\nimplementer\nreviewer\nrelease\nleader' ;;
    basic) echo $'planner\nimplementer\nreviewer\nleader' ;;
    team8) echo $'planner\nimplementer\nfrontend\ndata\nsecurity\nreviewer\nrelease\nleader' ;;
    plus1) echo $'planner\nreviewer\nimplementer\nvalidator\nleader' ;;
    *) echo "" ;;
  esac
}

branch_for_role() {
  case "$1" in
    leader) echo "codex/leader" ;;
    planner) echo "codex/planner" ;;
    implementer) echo "codex/implementer" ;;
    reviewer) echo "codex/reviewer" ;;
    validator) echo "codex/validator" ;;
    frontend) echo "codex/frontend" ;;
    data) echo "codex/data" ;;
    security) echo "codex/security" ;;
    release) echo "codex/release" ;;
    *) echo "" ;;
  esac
}

agent_label_for_role() {
  case "$1" in
    leader) echo "Codex0/Leader" ;;
    planner) echo "Codex1/Planner" ;;
    implementer) echo "Codex2/Implementer" ;;
    reviewer) echo "Codex3/Reviewer" ;;
    frontend) echo "Codex4/Frontend" ;;
    data) echo "Codex5/Data" ;;
    security) echo "Codex6/Security" ;;
    release) echo "Codex7/Release" ;;
    validator) echo "Codex8/Validator" ;;
    *) echo "$1" ;;
  esac
}

clip_line() {
  local text="$1"
  local max="$2"
  if [[ "${#text}" -le "$max" ]]; then
    printf '%s' "$text"
  else
    printf '%s' "${text:0:max-3}..."
  fi
}

step_role_from_rows() {
  local step="$1"
  printf '%s\n' "$STEP_ROWS" | awk -F'|' -v s="$step" '$1==s{print $2; exit}'
}

role_total_steps() {
  local role="$1"
  printf '%s\n' "$STEP_ROWS" | awk -F'|' -v r="$role" '$2==r{c++} END{print c+0}'
}

role_done_steps() {
  local run_dir="$1"
  local role="$2"
  local meta="$run_dir/meta.txt"
  local total=0
  local step=""
  local step_role=""
  while IFS='|' read -r step step_role; do
    [[ -z "$step" ]] && continue
    if [[ "$step_role" == "$role" ]]; then
      c="$(grep -Ec "^${step}\\.after=" "$meta" 2>/dev/null || true)"
      total=$((total + c))
    fi
  done <<< "$STEP_ROWS"
  echo "$total"
}

doc_for_role() {
  local mode="$1"
  local role="$2"
  local role_done="$3"
  case "$mode:$role" in
    team5:planner) echo "codex_council/planner.md" ;;
    team5:implementer) echo "codex_council/implementer.md" ;;
    team5:reviewer) echo "codex_council/reviewer.md" ;;
    team5:release) echo "codex_council/release.md" ;;
    team5:leader) echo "codex_council/decision.md" ;;
    basic:planner|team8:planner|plus1:planner) echo "codex_council/planner.md" ;;
    basic:implementer|team8:implementer|plus1:implementer) echo "codex_council/implementer.md" ;;
    team8:frontend) echo "codex_council/frontend.md" ;;
    team8:data) echo "codex_council/data.md" ;;
    team8:security) echo "codex_council/security.md" ;;
    team8:release) echo "codex_council/release.md" ;;
    basic:reviewer|team8:reviewer) echo "codex_council/reviewer.md" ;;
    plus1:reviewer)
      if [[ "$role_done" -ge 2 ]]; then
        echo "codex_council/reviewer.md"
      else
        echo "codex_council/challenge.md"
      fi
      ;;
    plus1:validator) echo "codex_council/qa.md" ;;
    basic:leader|team8:leader|plus1:leader) echo "codex_council/decision.md" ;;
    *) echo "" ;;
  esac
}

extract_claim_generic() {
  awk '
    BEGIN { code=0 }
    {
      line=$0
      sub(/\r$/, "", line)
      if (line ~ /^```/) { code=!code; next }
      if (code) next
      if (line ~ /^[[:space:]]*$/) next
      if (line ~ /^#/) next

      txt=line
      sub(/^[[:space:]]*[-*][[:space:]]*/, "", txt)
      sub(/^[[:space:]]*[0-9]+[.)][[:space:]]*/, "", txt)
      low=tolower(txt)

      if (low ~ /^(run_id|date|goal|plan source|planning baseline|input|inputs read|scope reviewed|reviewed target|branches\/commits|handoff|commands|result|checklist|files changed|planner commit|planner doc read|implementer commit|implementer doc read|planner branch\/doc|implementer branch\/doc)[[:space:]]*:/) next
      if (low ~ /^(goal|run_id|started_at|finished_at|dry_run|autostash|max_rework|notify_webhook_set|notify_mac|notify_bell)[[:space:]]*=/) next
      if (low ~ /^status:[[:space:]]*(go \| no-go|pass \| rework)$/) next
      if (txt ~ /^[[:space:]]*$/) next
      print txt
      exit
    }
  '
}

extract_claim_for_role() {
  local role="$1"
  local branch="$2"
  local doc="$3"

  if [[ -z "$branch" || -z "$doc" ]]; then
    echo "(no doc)"
    return
  fi

  if ! git -C "$ROOT" cat-file -e "${branch}:${doc}" 2>/dev/null; then
    echo "(no doc yet)"
    return
  fi

  if [[ "$role" == "leader" ]]; then
    local status summary
    status="$(git -C "$ROOT" show "${branch}:${doc}" | sed -n 's/^- Status:[[:space:]]*//p' | head -n 1)"
    summary="$(git -C "$ROOT" show "${branch}:${doc}" | sed -n 's/^- Summary:[[:space:]]*//p' | head -n 1)"
    if [[ -n "$status" || -n "$summary" ]]; then
      echo "Status=${status:-n/a}; ${summary:-no summary}"
      return
    fi
  fi

  git -C "$ROOT" show "${branch}:${doc}" | extract_claim_generic | head -n 1
}

status_line() {
  local run_dir="$1"
  local mode="$2"
  local max_rework="$3"
  local meta="$run_dir/meta.txt"
  local finished_at=""
  local done_count=0
  local total_count=0
  local percent=0
  local current_step="n/a"

  total_count="${STEP_TOTAL:-0}"

  if [[ -f "$meta" ]]; then
    done_count="$(grep -Ec '\.after=' "$meta" || true)"
    finished_at="$(sed -n 's/^finished_at=//p' "$meta" | tail -n 1)"
  fi

  if [[ "$total_count" -gt 0 ]]; then
    if [[ "$done_count" -gt "$total_count" ]]; then
      done_count="$total_count"
    fi
    percent=$(( done_count * 100 / total_count ))
  fi

  if [[ -n "$finished_at" ]]; then
    current_step="finished"
  elif [[ "$total_count" -gt 0 ]]; then
    local idx=$((done_count + 1))
    current_step="$(printf '%s\n' "$STEP_LABELS" | awk -v n="$idx" 'NR==n{print;exit}')"
    if [[ -z "$current_step" ]]; then
      current_step="finishing"
    fi
  fi

  printf '%s|%s|%s|%s|%s|%s\n' "$done_count" "$total_count" "$percent" "$current_step" "$finished_at" "$(bar "$percent")"
}

while true; do
  proc_pid="$(
    ps -axo pid=,command= \
      | grep -E 'leader_dispatch(_plus1|_team8)?\.sh' \
      | grep -F "$ROOT/codex_council/" \
      | grep -v grep \
      | awk '{print $1}' \
      | tail -n 1 \
      || true
  )"
  proc_cmd=""
  proc_line=""
  if [[ -n "$proc_pid" ]]; then
    proc_cmd="$(ps -p "$proc_pid" -o command= | head -n 1 || true)"
    if [[ -n "${proc_cmd// }" ]]; then
      proc_line="${proc_pid} ${proc_cmd}"
      proc_status="RUNNING"
    else
      proc_status="IDLE"
      proc_pid=""
    fi
  else
    proc_status="IDLE"
  fi

  mode="$(mode_from "$proc_cmd" "n/a")"
  latest_run_dir=""
  if [[ "$proc_status" == "RUNNING" ]]; then
    latest_run_dir="$(latest_run_unfinished_for_mode "$mode")"
    if [[ -z "$latest_run_dir" ]]; then
      latest_run_dir="$(latest_run_for_mode "$mode")"
    fi
  fi
  if [[ -z "$latest_run_dir" ]]; then
    latest_run_dir="$(latest_run_any)"
  fi

  run_id="n/a"
  max_rework=2
  if [[ -n "$latest_run_dir" ]]; then
    run_id="$(basename "$latest_run_dir")"
    if [[ "$proc_status" != "RUNNING" ]]; then
      mode="$(mode_from "$proc_cmd" "$run_id")"
    fi
    if [[ -f "$latest_run_dir/meta.txt" ]]; then
      mr="$(sed -n 's/^max_rework=//p' "$latest_run_dir/meta.txt" | tail -n 1)"
      if [[ "$mr" =~ ^[0-9]+$ ]]; then
        max_rework="$mr"
      fi
    fi
  fi

  steps_for_mode "$mode" "$max_rework"
  status_pack="0|0|0|n/a||[----------------------------]"
  if [[ -n "$latest_run_dir" ]]; then
    status_pack="$(status_line "$latest_run_dir" "$mode" "$max_rework")"
  fi

  done_count="$(printf '%s' "$status_pack" | cut -d'|' -f1)"
  total_count="$(printf '%s' "$status_pack" | cut -d'|' -f2)"
  percent="$(printf '%s' "$status_pack" | cut -d'|' -f3)"
  current_step="$(printf '%s' "$status_pack" | cut -d'|' -f4)"
  finished_at="$(printf '%s' "$status_pack" | cut -d'|' -f5)"
  progress_bar="$(printf '%s' "$status_pack" | cut -d'|' -f6)"
  current_role="$(step_role_from_rows "$current_step")"
  role_list="$(roles_for_mode "$mode")"

  last_event="(no events yet)"
  recent_events=""
  if [[ -f "$LOGFILE" ]]; then
    last_event="$(grep -E '^\[[0-9]{2}:[0-9]{2}:[0-9]{2}\] .*|^ERROR:' "$LOGFILE" | tail -n 1 || true)"
    recent_events="$(grep -E '^\[[0-9]{2}:[0-9]{2}:[0-9]{2}\] .*|^ERROR:' "$LOGFILE" | tail -n 12 || true)"
  fi

  if [[ "$NO_CLEAR" -eq 0 ]]; then
    clear
  fi

  echo "Orbit Dispatch Live"
  echo "time: $(date '+%Y-%m-%d %H:%M:%S')"
  echo "status: $proc_status"
  echo "mode: $mode"
  echo "run: $run_id"
  echo "run_dir: ${latest_run_dir:-n/a}"
  echo "step: ${done_count}/${total_count} ${progress_bar} ${percent}%"
  echo "current_step: $current_step"
  if [[ -n "$finished_at" ]]; then
    echo "finished_at: $finished_at"
  fi
  if [[ -n "$proc_line" ]]; then
    echo "process: $proc_line"
  fi
  echo "last_event: $last_event"

  echo
  echo "Agent board (what each agent is doing/saying):"
  printf '%-18s %-10s %-10s %-28s %s\n' "agent" "state" "steps" "latest_commit" "claim"
  if [[ -z "$role_list" ]]; then
    echo "(no role mapping for mode=$mode)"
  else
    while IFS= read -r role; do
      [[ -z "$role" ]] && continue
      role_total="$(role_total_steps "$role")"
      role_done="$(role_done_steps "$latest_run_dir" "$role")"

      role_state="PENDING"
      if [[ "$proc_status" == "RUNNING" && "$current_role" == "$role" ]]; then
        role_state="WORKING"
      elif [[ "$role_done" -gt 0 && "$role_done" -lt "$role_total" ]]; then
        role_state="PARTIAL"
      elif [[ "$role_done" -ge "$role_total" && "$role_total" -gt 0 ]]; then
        role_state="DONE"
      fi
      if [[ -n "$finished_at" && "$role_total" -gt 0 && "$role_done" -ge "$role_total" ]]; then
        role_state="DONE"
      fi

      branch="$(branch_for_role "$role")"
      commit_line="$(git -C "$ROOT" log -1 --pretty=format:'%h %s' "$branch" 2>/dev/null || echo '-')"
      doc_path="$(doc_for_role "$mode" "$role" "$role_done")"
      if [[ "$role_done" -eq 0 ]]; then
        claim="(no submission yet)"
      else
        claim="$(extract_claim_for_role "$role" "$branch" "$doc_path")"
        claim="${claim:-"(claim not found)"}"
      fi

      printf '%-18s %-10s %-10s %-28s %s\n' \
        "$(agent_label_for_role "$role")" \
        "$role_state" \
        "${role_done}/${role_total}" \
        "$(clip_line "$commit_line" 28)" \
        "$(clip_line "$claim" 120)"
    done <<< "$role_list"
  fi
  echo
  echo "Recent events:"
  if [[ -n "$recent_events" ]]; then
    echo "$recent_events"
  else
    echo "(empty)"
  fi

  step_log=""
  if [[ -n "$latest_run_dir" ]] && [[ -n "$current_step" ]] && [[ "$current_step" != "n/a" ]] && [[ "$current_step" != "finished" ]] && [[ "$current_step" != "finishing" ]]; then
    step_log="$latest_run_dir/${current_step}.stdout.log"
  fi

  echo
  echo "Current step output:"
  if [[ -n "$step_log" ]] && [[ -f "$step_log" ]]; then
    now_epoch="$(date +%s)"
    file_epoch="$(stat -f %m "$step_log" 2>/dev/null || echo "$now_epoch")"
    age=$(( now_epoch - file_epoch ))
    echo "file: $step_log (updated ${age}s ago)"
    tail -n "$STEP_TAIL_LINES" "$step_log" || true
  else
    echo "(no step log yet)"
  fi
  echo
  echo "Tip: Ctrl+C to stop monitoring"

  if [[ "$ONCE" -eq 1 ]]; then
    break
  fi
  sleep "$INTERVAL"
done
