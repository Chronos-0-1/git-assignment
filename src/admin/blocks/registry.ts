import {
  blockSchema,
  type BlockDTO,
} from "../../contracts/content";

export type KnownBlock = BlockDTO;
export type SupportedBlockType = KnownBlock["type"];
export type EditableBlock = KnownBlock | Record<string, unknown>;

export interface BlockValidationIssue {
  index: number;
  code: string;
  message: string;
  path: string;
}

export const SUPPORTED_BLOCK_TYPES: Array<{
  type: SupportedBlockType;
  label: string;
}> = [
  { type: "paragraph", label: "Paragraph" },
  { type: "heading", label: "Heading" },
  { type: "figure", label: "Figure" },
  { type: "pullQuote", label: "Pull Quote" },
  { type: "note", label: "Note" },
  { type: "threeEmbed", label: "3D Embed" },
  { type: "stickyScene", label: "Sticky Scene" },
];

function getText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function getObject(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function cloneEditableBlock<T>(value: T): T {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

export function getBlockType(block: EditableBlock): string {
  const maybeType = (block as { type?: unknown }).type;
  return typeof maybeType === "string" && maybeType.trim() ? maybeType : "unknown";
}

export function blockTitle(block: EditableBlock): string {
  const type = getBlockType(block);
  if (type === "paragraph") {
    return getText((block as { text?: unknown }).text).slice(0, 64) || "Paragraph";
  }
  if (type === "heading") {
    const heading = block as { level?: unknown; text?: unknown };
    return `H${typeof heading.level === "number" ? heading.level : "?"}: ${getText(heading.text).slice(0, 64) || "Heading"}`;
  }
  if (type === "figure") {
    const figure = getObject((block as { figure?: unknown }).figure);
    if (!figure) return "Figure";
    return getText(figure.caption) || getText(figure.alt) || getText(figure.url) || "Figure";
  }
  if (type === "pullQuote") {
    return getText((block as { quote?: unknown }).quote).slice(0, 64) || "Pull Quote";
  }
  if (type === "note") {
    return getText((block as { text?: unknown }).text).slice(0, 64) || "Note";
  }
  if (type === "threeEmbed") {
    const embed = block as { provider?: unknown; embedId?: unknown };
    const provider = getText(embed.provider);
    const embedId = getText(embed.embedId);
    if (provider || embedId) {
      return `${provider || "embed"}:${embedId || "-"}`;
    }
    return "3D Embed";
  }
  if (type === "stickyScene") {
    const scene = block as { indexLabel?: unknown; title?: unknown };
    const indexLabel = getText(scene.indexLabel);
    const title = getText(scene.title);
    return `${indexLabel || "--"} ${title || "Sticky Scene"}`.trim();
  }
  return `Unknown (${type})`;
}

function createBlockId() {
  const generated = globalThis.crypto?.randomUUID?.();
  if (generated) return generated;
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultBlock(type: SupportedBlockType): KnownBlock {
  if (type === "paragraph") {
    return { type: "paragraph", text: "새 문단" };
  }
  if (type === "heading") {
    return { type: "heading", level: 2, text: "새 제목" };
  }
  if (type === "figure") {
    return {
      type: "figure",
      figure: {
        url: "",
        alt: "",
        caption: "",
        credit: "",
      },
    };
  }
  if (type === "pullQuote") {
    return { type: "pullQuote", quote: "인용문", attribution: "" };
  }
  if (type === "note") {
    return { type: "note", text: "노트 내용", tone: "info" };
  }
  if (type === "stickyScene") {
    return {
      type: "stickyScene",
      id: createBlockId(),
      indexLabel: "01",
      title: "새 씬",
      captionLines: ["캡션 라인"],
      assetId: "",
      mediaType: "image",
      options: {
        scrim: "medium",
        align: "left",
        tone: "neutral",
        transition: "auto",
        triggerMode: "scroll",
        touchSwipeDistance: 120,
        smartLinkMode: "auto",
        panXStart: 0,
        panXEnd: 500,
        panDirection: "auto",
        panDurationMs: 3200,
      },
    };
  }
  return {
    type: "threeEmbed",
    provider: "custom",
    embedId: "",
    url: "",
    title: "",
  };
}

export function validateBlock(block: EditableBlock) {
  return blockSchema.safeParse(block);
}

export function validateBlocks(blocks: EditableBlock[]) {
  const parsed = blockSchema.array().safeParse(blocks);
  if (parsed.success) {
    return {
      ok: true as const,
      data: parsed.data,
      issues: [] as BlockValidationIssue[],
    };
  }

  const issues: BlockValidationIssue[] = parsed.error.issues.map((issue) => {
    const head = issue.path[0];
    const index = typeof head === "number" ? head : -1;
    const path = issue.path
      .slice(1)
      .map((segment) => String(segment))
      .join(".");

    return {
      index,
      code: issue.code,
      message: issue.message,
      path,
    };
  });

  return {
    ok: false as const,
    issues,
  };
}
