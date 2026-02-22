# CORS Allowlist Policy

## 핵심 원칙

- `Access-Control-Allow-Origin`은 허용 리스트 origin에만 반환합니다.
- wildcard(`*`)는 허용하지 않습니다.
- Capacitor WebView origin(`capacitor://localhost`, `ionic://localhost`)은 기본 허용합니다.
- 개발 편의를 위해 localhost/127.0.0.1 origin은 옵션으로 허용합니다.

## 환경 변수

- `ALLOWED_ORIGINS`
  - 새 표준 키. 설정 시 `CORS_ALLOWED_ORIGINS`보다 우선합니다.
- `CORS_ALLOWED_ORIGINS`
  - 하위 호환 키.
- `CORS_ALLOW_CAPACITOR_ORIGINS`
  - 기본 `true`.
- `CORS_ALLOW_LOCALHOST`
  - 기본 `true`.
- `CORS_ALLOWED_HEADERS`
- `CORS_ALLOWED_METHODS`

권장 예시:

```env
ALLOWED_ORIGINS=capacitor://localhost,ionic://localhost,https://arte.app,https://staging.arte.app
CORS_ALLOW_LOCALHOST=true
```

## Preflight

`OPTIONS /api/*` 요청은 preflight로 처리됩니다.

- 허용 origin: `204`
- 비허용 origin: `403`

## 검증 예시

```bash
curl -i -X OPTIONS http://localhost:3001/api/articles \
  -H "Origin: capacitor://localhost" \
  -H "Access-Control-Request-Method: GET"
```

```bash
curl -i -X OPTIONS http://localhost:3001/api/articles \
  -H "Origin: https://evil.example.com" \
  -H "Access-Control-Request-Method: GET"
```
