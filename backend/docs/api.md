# Backend API Contract

This document defines the request/response contract for the MVP read APIs.

## Global Rules
- Input validation: `zod` + `validateQuery` / `validateParams` / `validateBody` from `src/lib/validate.ts`
- Success response:
  - Single resource: `{ "data": ... }`
  - List resource: `{ "items": [...], "pageInfo": { ... } }`
- Error response:
  - `{ "error": { "code": "BAD_REQUEST|UNAUTHORIZED|FORBIDDEN|TOO_MANY_REQUESTS|NOT_FOUND|INTERNAL", "message": "..." } }`

### Route Validation Flow (Standard)
```ts
import { withApiHandler, dataResponse } from "@/lib/api-response";
import { validateQuery, validateParams } from "@/lib/validate";

export const GET = withApiHandler(async (request, context) => {
  const query = validateQuery(request, querySchema);
  const params = validateParams(await context.params, paramsSchema);
  return dataResponse({ query, params });
});
```

---

## GET /api/articles

### Query Contract
- `page?: number` (default 1)
- `pageSize?: number` (default 20, max 100)
- `q?: string`
- `tag?: string`
- `author?: string`
- `magazine?: string` (magazine slug)
- `sort?: "newest" | "oldest" | "title_asc" | "title_desc"`

### Response Contract
- `items: ArticleCardDTO[]`
- `pageInfo: { page, pageSize, totalItems, totalPages, hasNextPage, hasPreviousPage }`

### Example
```json
{
  "items": [
    {
      "slug": "asteroid-city-layered-worlds",
      "title": "애스터로이드 시티의 4층 구조",
      "summary": "극중극 구조를 층위별로 해설합니다.",
      "publishedAt": "2026-02-13T00:00:00+09:00",
      "cover": {
        "url": "https://cdn.example.com/covers/asteroid-city.jpg",
        "alt": "애스터로이드 시티 단체 장면",
        "caption": "Layer 01 key visual",
        "credit": "Still © Focus Features"
      },
      "tags": ["cinema", "wes-anderson"],
      "author": {
        "slug": "juno-frost",
        "name": "Juno Frost"
      },
      "magazineSlug": "arte-cinema-issue-01"
    }
  ],
  "pageInfo": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

---

## GET /api/articles/:slug

### Params Contract
- `slug: string`

### Response Contract
- `data: ArticleDetailDTO`

### Example
```json
{
  "data": {
    "slug": "asteroid-city-layered-worlds",
    "title": "애스터로이드 시티의 4층 구조",
    "summary": "영화의 중첩된 세계를 해설합니다.",
    "publishedAt": "2026-02-13T00:00:00+09:00",
    "updatedAt": "2026-02-13T09:20:00+09:00",
    "cover": {
      "url": "https://cdn.example.com/covers/asteroid-city.jpg",
      "alt": "애스터로이드 시티 단체 장면"
    },
    "tags": ["cinema", "analysis"],
    "author": {
      "slug": "juno-frost",
      "name": "Juno Frost",
      "bio": "영화와 사진을 다루는 에디터"
    },
    "magazine": {
      "slug": "arte-cinema-issue-01",
      "title": "사진과 영화"
    },
    "blocks": [
      { "type": "heading", "level": 2, "text": "01. The Play" },
      { "type": "paragraph", "text": "연극 본편의 세계..." },
      {
        "type": "figure",
        "figure": {
          "url": "https://cdn.example.com/stills/layer-1.jpg",
          "alt": "레이어 1 이미지",
          "credit": "Still © Focus Features"
        }
      }
    ]
  }
}
```

---

## GET /api/articles/:slug/figures

### Params Contract
- `slug: string`

### Response Contract
- `items: Array<{ order, url, alt, caption?, credit?, width?, height? }>`

### Example
```json
{
  "items": [
    {
      "order": 0,
      "url": "https://cdn.example.com/stills/layer-1.jpg",
      "alt": "레이어 1 이미지",
      "caption": "Layer 01 still",
      "credit": "Still © Focus Features",
      "width": 1920,
      "height": 1080
    }
  ]
}
```

---

## GET /api/magazines

### Response Contract
- `items: MagazineDTO[]`

### Example
```json
{
  "items": [
    {
      "slug": "arte-cinema-issue-01",
      "title": "사진과 영화",
      "templateKey": "cinema-longform-v1",
      "themeKey": "dark-editorial",
      "featured": true,
      "cover": {
        "url": "https://cdn.example.com/magazines/issue-01-cover.jpg",
        "alt": "Issue 01 cover"
      },
      "sections": [
        {
          "key": "cinema",
          "title": "Cinema",
          "description": "영화 중심 장편 에세이"
        }
      ]
    }
  ]
}
```

---

## GET /api/magazines/:slug

### Params Contract
- `slug: string`

### Response Contract
- `data: MagazineDTO`

### Example
```json
{
  "data": {
    "slug": "arte-cinema-issue-01",
    "title": "사진과 영화",
    "templateKey": "cinema-longform-v1",
    "themeKey": "dark-editorial",
    "featured": true,
    "cover": {
      "url": "https://cdn.example.com/magazines/issue-01-cover.jpg",
      "alt": "Issue 01 cover"
    },
    "sections": [
      { "key": "cinema", "title": "Cinema" },
      { "key": "archive", "title": "Archive" }
    ]
  }
}
```

---

## POST /api/cron/publish-scheduled

### Auth Contract
- `Authorization: Bearer <CRON_SECRET>` or `X-Cron-Secret: <CRON_SECRET>`

### Response Contract
- `data: { now: string, publishedCount: number }`

### Example
```json
{
  "data": {
    "now": "2026-02-14T00:00:00.000Z",
    "publishedCount": 2
  }
}
```

---

## Error Examples

Validation failure:
```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Invalid query. page: Expected number, received string"
  }
}
```

Server failure:
```json
{
  "error": {
    "code": "INTERNAL",
    "message": "Internal server error"
  }
}
```
