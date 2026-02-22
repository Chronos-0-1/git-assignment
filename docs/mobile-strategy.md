# Mobile Packaging Strategy (Web Magazine -> App Store / Play Store)

## Context

Current stack:

- Frontend: Vite + React SPA (interactive/3D WebGL heavy)
- Backend: `backend/` Next API + Prisma
- Goal: launch and operate in App Store / Play Store with startup-grade velocity

## 1) Packaging Options Comparison

| Option | 난이도/일정 리스크 | 성능(WebGL/스크롤)/안정성 | 스토어 심사 리스크(정책) | 유지보수 비용 |
|---|---|---|---|---|
| A) Capacitor (웹뷰 래핑) | 낮음~중간. 기존 SPA 재사용 가능. 4~8주 내 첫 출시 가능 | WebGL은 기기/웹뷰 엔진에 따라 편차. iOS WKWebView/Android WebView 최적화 필요. 앱 초기 안정화 필수 | 중간. “단순 웹 래퍼”로 보이면 리젝 위험(Apple 최소 기능성). 결제/링크 정책 정합성 필요 | 낮음~중간. 웹 코드 중심 단일 코드베이스 유지 |
| B) React Native 재구현 (웹뷰 최소화) | 높음. UI/상태/인터랙션 재구현 필요. 3~6개월+ | 네이티브 UI 안정성 높고 스크롤/전환 제어 유리. 다만 WebGL/3D는 별도 엔진/브릿지 비용 큼 | 낮음~중간. 네이티브 완성도 높으면 심사 안정적. 결제 정책 대응 구조 명확 | 높음. 웹+모바일 이중 코드베이스 운영 비용 큼 |
| C) PWA + 별도 최소 네이티브 앱 | 중간~높음. PWA와 네이티브 껍데기 이중 관리 | PWA 성능은 브라우저 의존. 스토어 앱과 동작 격차 발생 가능 | 높음. 스토어용 최소앱이 “실질 기능 부족”으로 보일 리스크. 정책 문구/링크 처리 복잡 | 중간~높음. 두 배포 채널(PWA/앱) 동기화 부담 |

## Recommendation (현재 상황 최적)

**A) Capacitor 우선**을 추천.

이유:

1. 이미 WebGL/인터랙티브가 SPA에 구현되어 있어 코드 재사용 효율이 가장 높음.
2. 시장 출시 속도(초기 매출/학습 사이클) 확보에 유리.
3. 이후 성능 병목 화면만 점진적으로 네이티브 전환(하이브리드 전략) 가능.

단, 아래는 반드시 포함해야 함:

- 앱 고유 가치(오프라인 캐시, 푸시, 공유/저장, 접근성 등) 추가
- 결제/계정/삭제/개인정보 정책 정합성 확보
- 기기별 WebGL fallback 및 프레임 저하 대응

## Store Policy Notes (검증 기준)

- Apple App Store Review Guidelines: [https://developer.apple.com/app-store/review/guidelines/](https://developer.apple.com/app-store/review/guidelines/)
- Google Play User Data / Data safety: [https://support.google.com/googleplay/android-developer/answer/10144311](https://support.google.com/googleplay/android-developer/answer/10144311)

정책은 수시 변경되므로 제출 직전 재검증 필요.

---

## 2) Recommended Plan (Capacitor 기준) - Ticket Backlog

## P0 (출시 차단 이슈)

### P0-1. 모바일 API base URL 분리 (/api 프록시 제거 의존 탈피)
- 목표: 모바일(실기기)에서 `Vite /api proxy` 없이 backend 직접 호출
- 변경:
  - `/Users/ijunseo/Downloads/Arte Codex/src/lib/api.ts`
  - `/Users/ijunseo/Downloads/Arte Codex/.env.staging` (신규)
  - `/Users/ijunseo/Downloads/Arte Codex/.env.production` (신규)
- 작업:
  - `VITE_API_BASE_URL` 도입 (`https://staging-api...`, `https://api...`)
  - `fetch` 래퍼에서 상대경로 대신 `new URL(path, baseUrl)` 사용
- 완료 기준:
  - 로컬/스테이징/프로덕션에서 동일 코드로 API 호출 성공

### P0-2. Capacitor 앱 골격 생성 (iOS/Android)
- 목표: 실제 설치 가능한 앱 패키지 생성
- 변경:
  - `/Users/ijunseo/Downloads/Arte Codex/capacitor.config.ts` (신규)
  - `/Users/ijunseo/Downloads/Arte Codex/ios/` (신규)
  - `/Users/ijunseo/Downloads/Arte Codex/android/` (신규)
- 작업:
  - Capacitor init + `webDir=build` 설정
  - 앱 아이콘/스플래시/앱 권한 최소 설정
- 완료 기준:
  - iOS/Android에서 앱 부팅 + 홈 화면 렌더

### P0-3. Staging/Production 앱 빌드 플로우 분리
- 목표: 앱 번들 단계에서 환경 분리 명확화
- 변경:
  - `/Users/ijunseo/Downloads/Arte Codex/package.json`
  - `/Users/ijunseo/Downloads/Arte Codex/docs/mobile-release/03-release-flow.md`
- 작업:
  - `build:mobile:staging`, `build:mobile:production` 스크립트
  - `.env.*` 주입 방식 고정
- 완료 기준:
  - staging 빌드가 staging API로만 연결되고 prod는 prod API로 연결

### P0-4. Deep Link (article slug) 지원
- 목표: `https://.../articles/:slug` 링크로 앱 진입 시 해당 아티클 열기
- 변경:
  - `/Users/ijunseo/Downloads/Arte Codex/src/App.tsx`
  - `/Users/ijunseo/Downloads/Arte Codex/src/lib/deeplink.ts` (신규)
  - iOS Associated Domains / Android App Links 설정 파일
- 작업:
  - 앱 시작/포그라운드 시 URL parse -> screen 상태 전환
  - fallback: 미존재 slug 에러 화면
- 완료 기준:
  - 웹 링크 클릭 -> 앱 열림 -> 해당 article 상세 이동

### P0-5. 계정 삭제 정책 대응 여부 확정
- 현황 판단:
  - 현재 백엔드에 실제 사용자 계정 생성/저장 기능은 없음
  - 프론트에 `Login/Signup` UI는 있으나 운영 계정 기능 미연동
- 작업:
  - 운영에서 계정 기능 미사용이면 스토어 메타데이터/정책 문서에 명시
  - 계정 기능 활성화 계획이면 삭제 API + 웹 삭제 페이지를 P0로 승격
- 완료 기준:
  - 심사 제출 문서와 앱 실제 기능 간 불일치 없음

### P0-6. 스토어 결제 정책 대비 아키텍처 확정
- 목표: 유료 구독 도입 시 리젝 없이 확장 가능한 구조 선반영
- 변경(백엔드 설계 티켓):
  - `backend/prisma/schema.prisma` (entitlement 관련 모델 추가 예정)
  - `backend/docs/billing.md` (신규)
- 권장 구조:
  - 앱 내 디지털 콘텐츠 결제는 IAP 중심
  - backend는 영수증 검증 후 `entitlements` 발급/갱신
- 완료 기준:
  - 결제 붙일 때 API/DB 확장 포인트가 명확

## P1 (출시 직후 안정화)

### P1-1. WebGL 성능/호환성 프로파일링 + fallback
- 저사양 기기에서 GPU 부하 시 정적 이미지/저품질 모드 제공
- FPS/메모리 기준 임계치 정의

### P1-2. 에러 추적 모바일 연동
- 모바일 런타임 에러 + API request-id 연계
- 크래시/blank screen 탐지 대시보드 구성

### P1-3. 오프라인/약한 네트워크 UX
- 마지막 읽은 기사 캐시
- 네트워크 재시도/오류 메시지 개선

## P2 (성장 단계)

### P2-1. 성능 병목 화면 선택적 네이티브 전환
- 첫 진입/스크롤 핵심 화면만 RN 또는 네이티브 모듈화

### P2-2. 결제/구독 운영 자동화
- App Store Server Notifications / Google RTDN 이벤트 수신
- entitlements 동기화 배치 + 알림

### P2-3. 실험/개인화
- 추천 피드 A/B 테스트
- 테마/전환 애니메이션 개인화

---

## Suggested Execution Order

1. `P0-1` API base URL 분리
2. `P0-2` Capacitor 앱 골격
3. `P0-3` staging/prod 빌드 분리
4. `P0-4` deep link
5. `P0-5` 계정 삭제 정책 확정
6. `P0-6` 결제/entitlement 백엔드 설계 고정
