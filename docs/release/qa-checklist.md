# Release QA Checklist

## Staging QA

- [ ] 회원가입/로그인/로그아웃이 정상 동작한다.
- [ ] 프리미엄 권한이 없을 때 Paywall이 노출된다.
- [ ] Paywall에서 `구매 복원` 버튼 위치를 확인했다(네이티브 앱).
- [ ] Paywall에서 `구독 관리` 버튼 위치를 확인했다(네이티브 앱).
- [ ] `로그인 → verify → entitlements refresh → unlock` 흐름을 확인했다.
- [ ] 앱 설정 화면에서 `Privacy / Terms / Support / Account Deletion` 링크가 보인다.
- [ ] 웹에서 `/legal/privacy`, `/legal/terms`, `/support`, `/account/delete` 페이지 접근이 가능하다.
- [ ] 앱 내 계정 삭제(`POST /api/account/delete`) 동작 후 로그아웃 상태로 돌아간다.
- [ ] `/account/delete` 웹 폼 제출 후 성공 응답을 확인했다.
- [ ] Debug/Diagnostics 화면에서 `health`, `me`, `entitlements(sync=1)` 점검이 가능하다.

## Production QA

- [ ] Debug/Diagnostics 메뉴가 노출되지 않는다.
- [ ] `/debug` 직접 접근 시 진입되지 않는다(홈 fallback 또는 차단).
- [ ] DEV bypass 버튼이 보이지 않는다.
- [ ] 앱이 production API base URL을 사용한다.
- [ ] Privacy/Terms/Support/Account Deletion 링크가 실제 운영 URL/정책 문서와 일치한다.

## Submission Gate

- [ ] App Store Review Notes 템플릿이 최신으로 작성되었다.
- [ ] Google Play 제출 시 계정 삭제 웹 링크(`/account/delete`)를 기입했다.
- [ ] 테스트 계정/리뷰 동선이 QA 결과와 동일하다.
