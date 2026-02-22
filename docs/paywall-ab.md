# Paywall A/B v1

## 실험 대상
- 카피/레이아웃/CTA/기본 플랜 강조 순서
- 가격 자체는 실험 대상이 아닙니다.

## 정책상 금지
- 외부 결제 유도 링크 금지
- 스토어 가격과 다른 임의 가격 문자열 표시 금지

## 실험 키
- `paywall_v1`

## 예시 variant config
```json
[
  {
    "id": "A",
    "weight": 50,
    "config": {
      "headline": "한 편의 에세이를 더 깊게",
      "subhead": "매주 큐레이션 · 전체 아카이브 · 오프라인 저장",
      "cta": "구독 시작하기",
      "defaultPlan": "yearly",
      "layout": "minimal",
      "triggerType": "onPremiumOpen"
    }
  },
  {
    "id": "B",
    "weight": 50,
    "config": {
      "headline": "ARTE 전체 아카이브를 여세요",
      "subhead": "광고 없이 · 오프라인 · 프리미엄 섹션",
      "cta": "프리미엄 열기",
      "defaultPlan": "monthly",
      "layout": "editorial",
      "triggerType": "onPremiumOpen"
    }
  }
]
```

## 측정 이벤트
- `purchase_paywall_view`
- `paywall_purchase_click`
- `paywall_purchase_success`
- `paywall_restore_success`

권장 분석 지표:
- `paywall_view -> purchase_success` 전환율
- variant별 `restore_success` 비율
