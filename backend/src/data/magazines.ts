import { magazineSchema, type MagazineDTO } from "../contracts";
import { z } from "zod";

const magazinesSeed: MagazineDTO[] = [
  {
    slug: "arte-cinema-issue-01",
    title: "사진과 영화",
    templateKey: "cinema-longform-v1",
    themeKey: "dark-editorial",
    featured: true,
    cover: {
      url: "https://cdn.arte.example/magazines/issue-01-cover.jpg",
      alt: "Issue 01 cover",
      caption: "Issue 01 cover still",
      credit: "Still © Arte Editorial",
    },
    sections: [
      {
        key: "cinema",
        title: "Cinema",
        description: "영화 비평과 해설",
      },
      {
        key: "archive",
        title: "Archive",
        description: "기존 발행분 아카이브",
      },
    ],
  },
];

export const magazinesData = z.array(magazineSchema).parse(magazinesSeed);
