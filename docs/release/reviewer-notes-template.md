# Reviewer Notes Template

## App Metadata

- App Name: `ARTE` (placeholder)
- Platform: `iOS / Android`
- Build: `<version+build>`
- Test Environment: `staging | production`

## Test Account (Placeholder Only)

- Email: `<reviewer-test@example.com>`
- Password: `<replace-before-submit>`

## Reviewer Flow

1. 앱 실행 후 로그인 화면으로 이동합니다.
2. 테스트 계정으로 로그인합니다.
3. 샘플 아티클 상세 화면으로 이동합니다.
4. premium 미보유 상태에서 Paywall 노출을 확인합니다.
5. 네이티브 앱에서 `구매 복원`/`구독 관리` 위치를 확인합니다.
6. 설정(Settings)에서 `Privacy`, `Terms`, `Support`, `Account Deletion` 경로를 확인합니다.
7. 계정 삭제는 앱 내에서 `Delete account` 버튼으로 시작할 수 있습니다.

## Account Deletion

- In-app deletion start: `Settings -> Account deletion`
- Web deletion request URL (Google Play 제출용): `https://<your-domain>/account/delete`

## Policy Notes

- 디지털 구독은 스토어 IAP를 사용합니다.
- 외부 결제 링크를 앱 내에 제공하지 않습니다.
- 민감정보(토큰/키/영수증)는 앱 로그/화면에 노출되지 않도록 처리되어 있습니다.
