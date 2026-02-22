# 17. Store Ops Runbook

## 1) 릴리즈 준비

- [ ] `fastlane/metadata/**` 텍스트를 실제 운영 문구로 교체
- [ ] `npm run validate:store-metadata` 통과 확인 (`STORE_METADATA_REQUIRED=1`)
- [ ] staging 환경에서 TestFlight/Play internal 사전 검증 완료

## 2) Staging 배포

- [ ] iOS: `ios-testflight-staging` workflow 실행
- [ ] Android: `android-play-internal-staging` workflow 실행
- [ ] 핵심 시나리오(앱 실행, 결제/복원, 딥링크) smoke 확인

## 3) Production 업로드 (tag)

- [ ] 태그 생성/푸시: `vX.Y.Z`
- [ ] iOS production workflow 성공 확인 (pilot + metadata)
- [ ] Android production workflow 성공 확인 (internal/closed + metadata)
- [ ] Sentry 릴리즈와 sourcemap 업로드 상태 확인

## 4) Android 승격 + 점진 배포

- [ ] `android-rollout` workflow 실행 (operation=`promote`, rollout=`0.1`)
- [ ] 에러/크래시 지표 확인 후 rollout=`0.5`
- [ ] 이상 없으면 rollout=`1.0`, `releaseStatus=completed`

## 5) 장애 대응 / 롤백

- [ ] 태그 삭제 대신 핫픽스 버전(`vX.Y.Z+1`)으로 재배포
- [ ] Android staged rollout 중 이상 징후 시 `releaseStatus=halted` 고려
- [ ] Sentry 이슈 급증 시 promote/rollout 중단

## 6) 권한/보안 운영

- [ ] GitHub `production` environment 승인자(Required reviewers) 유지
- [ ] 키 순환(rotate) 주기 운영 문서대로 수행
- [ ] CI 로그에서 시크릿/토큰 출력 여부 정기 점검

## 7) 릴리즈 후 체크 (1시간 / 24시간)

1시간 내:

- [ ] `post-release-smoke` workflow 성공 여부 확인
- [ ] Sentry 신규 치명 이슈 급증 여부 확인
- [ ] Android rollout 10% 구간 결제/로그인 핵심 지표 확인

24시간 내:

- [ ] Android rollout 50% -> 100% 승격 판단
- [ ] crash-free 지표 및 ANR/비정상 종료 추세 확인
- [ ] 구독/결제 이벤트 누락 여부 점검
- [ ] 딥링크/공유링크 유입 경로 이상 여부 점검
