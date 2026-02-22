# 16. Store Metadata Validation

## 목적

- 스토어 설명/키워드/릴리즈노트가 비어 있거나 placeholder 상태로 배포되는 실수를 방지
- production 태그 릴리즈에서 메타데이터 누락을 사전에 fail-fast

## 메타데이터 파일 위치

- iOS:
  - `fastlane/metadata/ko-KR/description.txt`
  - `fastlane/metadata/ko-KR/keywords.txt`
  - `fastlane/metadata/ko-KR/release_notes.txt`
  - `fastlane/metadata/en-US/description.txt`
  - `fastlane/metadata/en-US/keywords.txt`
  - `fastlane/metadata/en-US/release_notes.txt`
- Android:
  - `fastlane/metadata/android/ko-KR/title.txt`
  - `fastlane/metadata/android/ko-KR/full_description.txt`
  - `fastlane/metadata/android/ko-KR/short_description.txt`
  - `fastlane/metadata/android/ko-KR/changelog.txt` (template)
  - `fastlane/metadata/android/ko-KR/changelogs/<versionCode>.txt` (generated)
  - `fastlane/metadata/android/en-US/title.txt`
  - `fastlane/metadata/android/en-US/full_description.txt`
  - `fastlane/metadata/android/en-US/short_description.txt`
  - `fastlane/metadata/android/en-US/changelog.txt` (template)
  - `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` (generated)

## 검증 규칙

- 각 파일에 `TODO_REPLACE_ME`가 남아 있으면 실패
- `STORE_METADATA_REQUIRED=1`일 때만 엄격 검증 실행
- `STORE_METADATA_REQUIRED=0` 또는 미지정이면 검증 스킵(성공 종료)

## 실행 명령

```bash
npm run validate:store-metadata
```

Android changelog 파일 생성:

```bash
ANDROID_VERSION_CODE=1234 npm run prepare:android-changelog
```

## 권장 운영 정책

- staging workflow: `STORE_METADATA_REQUIRED=0` 허용
- production(tag) workflow: `STORE_METADATA_REQUIRED=1` 강제
- 실제 텍스트는 비즈니스/법무 승인본으로 교체 후 릴리즈

## 보안 주의

- 메타데이터 검증 스크립트는 파일 전체 내용을 로그로 출력하지 않음
- CI에서 `printenv`/secrets dump 금지
