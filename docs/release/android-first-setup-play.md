# Android First Setup (Google Play) Checklist

이 문서는 Play Console Internal Track 업로드를 처음 연결할 때 필요한 수동 작업을 클릭 순서로 정리한 체크리스트입니다.
시크릿 값 자체는 절대 문서/로그/채팅에 기록하지 마세요.

## A. Play Console 앱 생성

- [ ] [Play Console](https://play.google.com/console) 로그인
- [ ] **All apps > Create app** 클릭
- [ ] 앱 이름 / 기본 언어 / 앱/게임 구분 입력
- [ ] 앱 생성 완료
- [ ] (권장) staging/prod 운영 전략 결정:
  - [ ] 별도 applicationId 앱 2개
  - [ ] 또는 flavor 기반 단일 repo 전략
- [ ] App signing by Google Play 안내 확인
- [ ] Internal testing 트랙 생성
- [ ] 테스트 트랙 테스터 그룹 생성

## B. 패키지명(applicationId) 확인

- [ ] Android 프로젝트 `applicationId` 확인
- [ ] Play Console 앱 package name과 완전히 일치하는지 확인
- [ ] CI `ANDROID_PACKAGE_NAME` 값으로 등록할 문자열 기록
- [ ] 불일치 증상 확인:
  - [ ] `supply` 404/400
  - [ ] 업로드 실패 및 트랙 미인식

## C. 서비스 계정 + API access

- [ ] Google Cloud Console 프로젝트 생성/선택
- [ ] **Google Play Developer API** 활성화
- [ ] Service Account 생성
- [ ] JSON key 발급(다운로드)
- [ ] Play Console > **Setup > API access** 이동
- [ ] Service Account 연결
- [ ] 최소 권한 부여(예: Release manager)
- [ ] JSON 원문/파일은 안전한 위치에 보관
- [ ] JSON을 base64로 변환해 `PLAY_JSON_KEY_BASE64`로 저장 준비

## D. 업로드 keystore 준비

- [ ] 업로드용 keystore 생성
- [ ] alias / store password / key password 기록
- [ ] keystore 파일 백업(2곳 이상 권장)
- [ ] keystore 파일을 base64로 변환해 `ANDROID_KEYSTORE_BASE64` 준비

## E. GitHub Environments 반영

- [ ] `staging` Environment에 Android 필수 키 등록
- [ ] `production` Environment에 Android 필수 키 등록
- [ ] 키 이름은 `docs/release/android-ci-secrets.md` 기준으로 입력

## F. 업로드 전 검증 순서

- [ ] `npm run build:web`
- [ ] `npm run mobile:sync`
- [ ] `SKIP_UPLOAD=1 bundle exec fastlane android android_internal env:staging`
- [ ] staging 업로드 성공 후 production 진행

## 보안 체크

- [ ] `PLAY_JSON_KEY_BASE64` 원문을 로그/채팅에 출력하지 않음
- [ ] `ANDROID_KEYSTORE_BASE64` 원문을 로그/채팅에 출력하지 않음
- [ ] keystore 비밀번호/alias 비밀번호를 로그/문서에 평문 기록하지 않음
- [ ] CI 로그에 시크릿 값이 노출되지 않는지 확인

