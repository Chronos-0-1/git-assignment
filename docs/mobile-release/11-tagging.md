# 11. Tagging Rule for Production Release

## 태그 규칙

- production 릴리즈 트리거: `v*` 태그 push
- 예시: `v1.0.0`, `v1.0.1`, `v2.0.0`

## 태그 생성

```bash
git tag v1.0.0
git push origin v1.0.0
```

## 실행되는 workflow

- iOS production: `.github/workflows/ios-testflight-production.yml`
- Android production: `.github/workflows/android-play-internal-production.yml`

## rollback 원칙

- 태그 삭제 롤백보다 새 태그(`v1.0.1`)로 교정 릴리즈 권장
- 스토어 업로드 후에는 완전 롤백이 어렵기 때문에 patch 태그로 대응

## 운영 권장

- production environment에 Required reviewers 설정
- staging에서 먼저 검증 후 production 태그 생성
