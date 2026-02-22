# Codex Council Workflow (Leader-Driven)

## Roles
- Codex0 (Leader/Orchestrator): controls execution order, records decisions, and approves merge targets.
- Codex1 (Planner): writes execution plan only in `codex_council/planner.md`.
- Codex2 (Implementer): implements code and must update `codex_council/implementer.md`.
- Codex3 (Reviewer/QA): reviews implementer changes and writes `codex_council/reviewer.md`.
- Codex7 (Release): writes release decision/checklist in `codex_council/release.md`.

## Branch / Worktree Mapping
- `codex/leader` -> `/Users/ijunseo/Downloads/ArteCodex_backend_codex0`
- `codex/planner` -> `/Users/ijunseo/Downloads/ArteCodex_backend_codex1`
- `codex/implementer` -> `/Users/ijunseo/Downloads/ArteCodex_backend_codex2`
- `codex/reviewer` -> `/Users/ijunseo/Downloads/ArteCodex_backend_codex3`
- `codex/release` -> `/Users/ijunseo/Downloads/ArteCodex_backend_codex7`
- `main` -> `/Users/ijunseo/Downloads/Arte Codex/backend`

## Operating Rule
- Agents do not chat directly.
- Communication happens only through Git commits and `codex_council/*.md` handoff files.
- Codex0 never blocks waiting for user confirmation during a cycle.

## One-Cycle SOP
1. Codex0 starts cycle and updates `codex_council/decision.md` with cycle goal and scope.
2. Codex1 commits `codex_council/planner.md`.
3. Codex2 reads planner doc with `git show codex/planner:codex_council/planner.md`, implements, commits.
4. Codex3 reads implementer doc with `git show codex/implementer:codex_council/implementer.md`, reviews, commits.
5. Codex7 reads review doc and commits `codex_council/release.md` with GO/NO-GO + release checklist.
6. Codex0 reads review/release, decides accept/rework, updates `codex_council/decision.md`.
7. If accepted, Codex0 integrates implementer commit into `main` (merge/cherry-pick policy).

## Gate Checks
- Planner done: `git log --oneline codex/leader..codex/planner`
- Implementer done: `git log --oneline codex/leader..codex/implementer`
- Reviewer done: `git log --oneline codex/leader..codex/reviewer`
- Release done: `git log --oneline codex/leader..codex/release`
- Quick status: `bash codex_council/council_status.sh`

## Prompt Templates
- `codex_council/prompts/codex0_leader.md`
- `codex_council/prompts/codex1_planner.md`
- `codex_council/prompts/codex2_implementer.md`
- `codex_council/prompts/codex3_reviewer.md`

## Start Commands
```bash
# Terminal 0 (Leader)
cd /Users/ijunseo/Downloads/ArteCodex_backend_codex0 && git switch codex/leader && /Applications/Codex.app/Contents/Resources/codex

# Terminal 1 (Planner)
cd /Users/ijunseo/Downloads/ArteCodex_backend_codex1 && git switch codex/planner && /Applications/Codex.app/Contents/Resources/codex

# Terminal 2 (Implementer)
cd /Users/ijunseo/Downloads/ArteCodex_backend_codex2 && git switch codex/implementer && /Applications/Codex.app/Contents/Resources/codex

# Terminal 3 (Reviewer)
cd /Users/ijunseo/Downloads/ArteCodex_backend_codex3 && git switch codex/reviewer && /Applications/Codex.app/Contents/Resources/codex

# Terminal 7 (Release)
cd /Users/ijunseo/Downloads/ArteCodex_backend_codex7 && git switch codex/release && /Applications/Codex.app/Contents/Resources/codex
```

## No-Question Policy
- In each Codex prompt, include: "중간에 사용자 의견을 묻지 말고 완료 보고만 하라."
- Use only file handoff + commit handoff between roles.

## One-Command Auto Run
```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch.sh "사용자 의견/댓글/좋아요 기능 구현"
```

- 위 명령은 기본적으로 Team5 플로우(Planner -> Implementer -> Reviewer -> Release -> Leader)를 실행
- 각 역할은 `codex exec` 비대화 모드로 자동 수행
- 로그/결과는 `codex_council/runs/<run_id>/`에 저장
- 기본값으로 각 워크트리가 dirty면 자동 stash 후 진행 (`--no-autostash`로 비활성화 가능)
- 기본값으로 완료/실패 시 macOS 알림 전송

다른 모드를 쓰려면:
```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch.sh --team8 "요청내용"
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch.sh --plus1 "요청내용"
```

## Notifications
```bash
# macOS 알림 + 벨 소리
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch.sh --notify-bell "요청내용"

# macOS 알림 끄기
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch.sh --no-notify-mac "요청내용"

# Slack/웹훅 알림(선택)
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch.sh --notify-webhook "https://example.com/webhook" "요청내용"
```

## Live Progress View
클로드 코드처럼 진행 상태를 직관적으로 보려면 별도 터미널에서 아래를 실행:

```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/dispatch_live.sh
```

- `RUNNING/IDLE`, 현재 runner 모드, run id, 단계 진행률, 최근 이벤트를 2초마다 갱신
- `Agent board`에서 각 Codex의 현재 상태(`PENDING/WORKING/PARTIAL/DONE`)와 주장(claim) 요약을 함께 표시
- 1회 스냅샷만 보려면:

```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/dispatch_live.sh --once
```

## Team 8 Setup
```bash
# codex0~7 worktree/branch 생성 (한 번만 실행)
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/setup_team8.sh
```

### Team 8 Roles
- Codex0: Leader (`codex/leader`)
- Codex1: Planner (`codex/planner`)
- Codex2: Implementer/Backend (`codex/implementer`)
- Codex4: Frontend (`codex/frontend`)
- Codex5: Data (`codex/data`)
- Codex6: Security (`codex/security`)
- Codex3: Reviewer/QA (`codex/reviewer`)
- Codex7: Release (`codex/release`)

### Team 8 One-Command Run
```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch_team8.sh "요청내용"
```

- 실행 순서: `Planner -> Implementer -> Frontend -> Data -> Security -> Reviewer -> Release -> Leader`
- 역할 간 의견 교환은 `codex_council/*.md` handoff 문서로 진행
- 중복 실행 방지를 위해 Team8 러너는 lock 파일(`.dispatch_team8.lock`) 사용

## Plus1 Team (Recommended)
Planner 초안 -> Reviewer 사전 반박 -> Planner 반영 -> Implementer 구현 -> Validator 검증 -> Reviewer 코드리뷰 -> Implementer 재작업(최대 1~2회) -> Leader 결론

### Setup
```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/setup_team_plus1.sh
```

### Sync After Current Run
현재 실행 중인 dispatch가 끝난 뒤 아래를 1회 실행해 plus1 규칙을 각 브랜치에 동기화:
```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/sync_council_branches.sh
```

### One-Command Run
```bash
bash /Users/ijunseo/Downloads/Arte Codex/backend/codex_council/leader_dispatch_plus1.sh --max-rework 2 "요청내용"
```

### Roles
- Codex0: Leader (`codex/leader`)
- Codex1: Planner (`codex/planner`)
- Codex2: Implementer (`codex/implementer`)
- Codex3: Reviewer (`codex/reviewer`)
- Codex8: Validator (`codex/validator`)
