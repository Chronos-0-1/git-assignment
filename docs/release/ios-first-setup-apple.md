# iOS First Setup (Apple) Checklist

이 문서는 TestFlight 업로드를 처음 연결할 때 필요한 Apple 콘솔 작업을 클릭 순서대로 정리한 체크리스트입니다.
시크릿 값 자체는 이 문서에 적지 말고, 어디서 복사하는지만 확인하세요.

## A. Apple Developer: Bundle ID / Signing 준비

- [ ] [developer.apple.com](https://developer.apple.com/account) 로그인
- [ ] **Certificates, Identifiers & Profiles** 진입
- [ ] **Identifiers > App IDs > +** 클릭
- [ ] Production Bundle ID 생성 (예: `com.yourcompany.arte`)
- [ ] (권장) Staging Bundle ID 생성 (예: `com.yourcompany.arte.staging`)
- [ ] 필요한 Capability만 활성화:
  - [ ] Associated Domains (유니버설 링크 사용할 때)
  - [ ] In-App Purchase
  - [ ] Sign In with Apple (사용 시)
- [ ] Team ID 확인 (GitHub Environment `APPLE_TEAM_ID`에 넣을 값)

## B. App Store Connect: 앱 생성

- [ ] [appstoreconnect.apple.com](https://appstoreconnect.apple.com) 로그인
- [ ] **Apps > + > New App** 클릭
- [ ] 앱 이름 입력
- [ ] Bundle ID 선택 (Production 앱)
- [ ] SKU 입력
- [ ] 앱 생성 완료
- [ ] (권장) Staging 앱도 동일하게 생성

## C. App Store Connect API Key 생성

- [ ] **Users and Access > Integrations > Team Keys** 이동
- [ ] **Generate API Key** 클릭
- [ ] Key 이름/권한 설정 후 생성
- [ ] `.p8` 파일 다운로드 (한 번만 다운로드 가능)
- [ ] **Key ID** 복사
- [ ] **Issuer ID** 복사
- [ ] `.p8`를 로컬에서 base64로 변환 (값은 절대 커밋/로그 금지)

## D. match(서명 저장소) 준비

- [ ] 인증서 저장용 private git repo 준비
- [ ] repo URL 확보 (`MATCH_GIT_URL`)
- [ ] `MATCH_PASSWORD` 생성/보관
- [ ] (선택) git 접근방식 결정:
  - [ ] HTTPS + PAT
  - [ ] SSH key

## E. TestFlight 기본 설정

- [ ] App Store Connect 앱에서 **TestFlight** 탭 진입
- [ ] Internal Testing 그룹 생성
- [ ] 내부 테스터 추가
- [ ] 빌드 업로드 후 테스트 가능 상태 확인

## F. GitHub Environments 입력

- [ ] `staging` Environment 생성/확인
- [ ] `production` Environment 생성/확인
- [ ] `docs/release/ios-ci-secrets.md` 표 기준으로 키 등록

## G. 보안 체크 (필수)

- [ ] `.p8` 원문을 채팅/PR/이슈에 붙여넣지 않음
- [ ] base64 값을 터미널에 echo 하지 않음
- [ ] 시크릿은 GitHub Environments/로컬 비밀 파일에만 보관
- [ ] 스크린샷 공유 전에 시크릿 노출 여부 확인

