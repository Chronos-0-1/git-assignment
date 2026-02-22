# Mobile Release First Setup (Human Checklist)

이 문서는 **사람 손 1회 세팅** 체크리스트입니다.
이번 단계(10.15-1)에서는 실제 콘솔 작업을 당장 완료하지 않아도 됩니다.

## 지금 단계에서 아직 안 해도 되는 것

- Apple Developer / App Store Connect 실제 앱 생성
- fastlane match 인증서 저장소 실사용 세팅
- Google Play Console 앱 생성/트랙 오픈
- 실제 업로드 키/서비스 계정 발급 및 CI 연결

## 나중에 반드시 해야 하는 것

### Apple (iOS)

- [ ] Apple Developer Program 계정/권한 준비
- [ ] App Store Connect 앱 생성 (staging/prod bundle id 전략 확정)
- [ ] Bundle ID 확정 (`com.company.app`, `com.company.app.staging` 등)
- [ ] App Store Connect API Key 발급 (`KEY_ID`, `ISSUER_ID`, `.p8`)
- [ ] Match 저장소 생성 및 접근 권한 준비
- [ ] TestFlight Internal Test 그룹 구성

### Google Play (Android)

- [ ] Play Console 앱 생성
- [ ] 패키지명 확정 (`applicationId`)
- [ ] Internal testing track 활성화
- [ ] Service Account 생성 + Play Console API Access 연결
- [ ] 업로드용 keystore 생성 및 보관 정책 확정
- [ ] 테스터 그룹/라이선스 테스터 등록

### 공통

- [ ] staging / production GitHub Environment 분리
- [ ] API base URL 분리
- [ ] 릴리즈 담당자/승인 절차 정의

## 주의

- 시크릿 값 자체를 문서/레포에 쓰지 말고, **키 이름만** 기록합니다.
- base64 원문/개인키 파일은 커밋 금지입니다.
