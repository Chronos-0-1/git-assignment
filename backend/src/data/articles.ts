import {
  articleCardSchema,
  articleDetailSchema,
  type ArticleCardDTO,
  type ArticleDetailDTO,
} from "../contracts";
import { z } from "zod";

const articleCardsSeed: ArticleCardDTO[] = [
  {
    slug: "asteroid-city-layered-worlds",
    title: "애스터로이드 시티의 4층 구조",
    summary: "극중극의 네 층위를 시각적 문법과 함께 읽어낸다.",
    publishedAt: "2026-02-13T09:00:00+09:00",
    cover: {
      url: "https://cdn.arte.example/articles/asteroid-city/cover.jpg",
      alt: "애스터로이드 시티 단체 스틸",
      caption: "Layered world still",
      credit: "Still © Focus Features",
    },
    tags: ["cinema", "wes-anderson", "analysis"],
    author: {
      slug: "juno-frost",
      name: "Juno Frost",
    },
    magazineSlug: "arte-cinema-issue-01",
  },
  {
    slug: "camera-lucida-and-mourning",
    title: "밝은 방과 애도의 이미지",
    summary: "바르트의 문장을 통해 사진의 상실 감각을 다시 읽는다.",
    publishedAt: "2026-02-10T10:30:00+09:00",
    cover: {
      url: "https://cdn.arte.example/articles/camera-lucida/cover.jpg",
      alt: "흑백 인물 초상 이미지",
      credit: "Photo © Arte Editorial",
    },
    tags: ["photography", "theory"],
    author: {
      slug: "sarah-lee",
      name: "Sarah Lee",
    },
    magazineSlug: "arte-cinema-issue-01",
  },
  {
    slug: "staging-the-absurd",
    title: "부조리를 연출하는 무대의 방식",
    summary: "색채, 동선, 프레이밍으로 구축된 부조리의 질서를 분석한다.",
    publishedAt: "2026-01-28T14:00:00+09:00",
    cover: {
      url: "https://cdn.arte.example/articles/staging-absurd/cover.jpg",
      alt: "무대 조명 아래 인물들",
      caption: "Staging and absurdity",
      credit: "Still © Arte Editorial",
    },
    tags: ["cinema", "direction"],
    author: {
      slug: "james-park",
      name: "James Park",
    },
    magazineSlug: "arte-cinema-issue-01",
  },
];

const articleDetailsSeed: ArticleDetailDTO[] = [
  {
    slug: "asteroid-city-layered-worlds",
    title: "애스터로이드 시티의 4층 구조",
    summary: "극중극의 네 층위를 시각적 문법과 함께 읽어낸다.",
    publishedAt: "2026-02-13T09:00:00+09:00",
    updatedAt: "2026-02-13T12:00:00+09:00",
    cover: {
      url: "https://cdn.arte.example/articles/asteroid-city/cover.jpg",
      alt: "애스터로이드 시티 단체 스틸",
      caption: "Layered world still",
      credit: "Still © Focus Features",
    },
    tags: ["cinema", "wes-anderson", "analysis"],
    author: {
      slug: "juno-frost",
      name: "Juno Frost",
      bio: "영화와 사진의 접점을 다루는 에디터",
    },
    magazine: {
      slug: "arte-cinema-issue-01",
      title: "사진과 영화",
    },
    blocks: [
      {
        type: "heading",
        level: 2,
        text: "1. The Play",
      },
      {
        type: "paragraph",
        text: "풀 컬러 시네마스코프의 무대 세계는 이야기의 표면이자 관객의 첫 인식 층위다.",
      },
      {
        type: "figure",
        figure: {
          url: "https://cdn.arte.example/articles/asteroid-city/layer-1.jpg",
          alt: "레이어 1 장면",
          caption: "Layer 01 still",
          credit: "Still © Focus Features",
        },
      },
      {
        type: "pullQuote",
        quote: "잠들지 않으면 깨어날 수 없다.",
        attribution: "Asteroid City",
      },
      {
        type: "note",
        text: "층위 전환은 서사의 의미 전환과 1:1로 대응한다.",
        tone: "info",
      },
      {
        type: "threeEmbed",
        provider: "threejs",
        embedId: "asteroid-city-layers-v1",
        title: "4-Layer Depth Demo",
      },
    ],
  },
];

export const articleCardsData = z.array(articleCardSchema).parse(articleCardsSeed);
export const articleDetailsData = z.array(articleDetailSchema).parse(articleDetailsSeed);
