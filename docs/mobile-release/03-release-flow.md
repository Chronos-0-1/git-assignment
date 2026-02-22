# Mobile Release Flow

## Staging flow

트리거:
- `workflow_dispatch`
- `push` to `main`

워크플로:
- iOS: `.github/workflows/ios-testflight-staging.yml`
- Android: `.github/workflows/android-play-internal-staging.yml`

동작:
1. `VITE_API_BASE_URL`를 GitHub Environment(`staging`)에서 주입
2. `SENTRY_UPLOAD=1`로 sourcemap 생성/업로드 후 `.map` 삭제
3. 웹 빌드 + Capacitor sync
4. Fastlane staging lane 실행
5. Android track은 `ANDROID_PLAY_TRACK_STAGING`으로 제어(기본 `internal`)
6. iOS는 `IOS_DISPLAY_NAME_STAGING`/`IOS_APPICON_NAME_STAGING`을 `xcargs`로 주입
7. 워크플로 마지막에 Slack/Discord 알림(웹훅이 있으면 전송, 없으면 skip)
8. 누락된 키는 키 이름만 출력하고 fail-fast
9. (선택) 메타데이터 텍스트 업로드 lane 별도 실행 가능

## iOS match policy

- 최초 1회(로컬 mac): `bundle exec fastlane ios ios_match_init` (`readonly=false`)
- 이후 CI: `readonly=true` 강제

## Production flow

트리거:
- `push` tags: `v*` only

워크플로:
- iOS: `.github/workflows/ios-testflight-production.yml`
- Android: `.github/workflows/android-play-internal-production.yml`

동작:
1. `production` environment 값 주입
2. 태그(`v1.2.3`)에서 버전(`1.2.3`) 자동 파싱
3. `STORE_METADATA_REQUIRED=1`로 스토어 메타데이터 placeholder 검증
4. `SENTRY_UPLOAD=1`로 sourcemap 생성/업로드 후 `.map` 삭제
5. 빌드 번호/코드: `github.run_number`
6. iOS production lane 실행(TestFlight)
7. Android production lane 실행(track은 `ANDROID_PLAY_TRACK_PRODUCTION`으로 제어)
8. iOS `deliver` 텍스트 메타데이터 업로드 실행
9. Android `supply` 텍스트 메타데이터 업로드 실행
10. 워크플로 마지막에 Slack/Discord 알림(웹훅이 있으면 전송, 없으면 skip)
11. production environment 보호(Required reviewers) 권장

## Android staged rollout

- 별도 workflow: `.github/workflows/android-rollout.yml`
- 운영 권장 순서:
  1. `promote` + `rollout=0.1`
  2. `set_rollout` + `rollout=0.5`
  3. `set_rollout` + `rollout=1.0` + `releaseStatus=completed`

## Tag rule

- 형식: `v1.0.0`, `v1.0.1`, ...
- 생성 예시:

```bash
git tag v1.0.0
git push origin v1.0.0
```

세부 규칙은 `docs/mobile-release/11-tagging.md` 참조.
