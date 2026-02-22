import { z } from "zod";
import { blockSchema, type BlockDTO } from "@/contracts";

export type ContentLintSeverity = "WARN" | "ERROR";

export interface ContentLintIssue {
  severity: ContentLintSeverity;
  code: string;
  message: string;
  order?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidUrl(value: string) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function hasText(value: string | null | undefined) {
  return !!value && value.trim().length > 0;
}

export function lintArticleBlocks(blocks: BlockDTO[]): ContentLintIssue[] {
  const issues: ContentLintIssue[] = [];

  for (const [order, block] of blocks.entries()) {
    if (block.type !== "figure") {
      continue;
    }

    if (!hasText(block.figure.url) || !isValidUrl(block.figure.url)) {
      issues.push({
        severity: "ERROR",
        code: "FIGURE_URL_INVALID",
        message: "Figure block must contain a valid image URL.",
        order,
      });
    }

    if (!hasText(block.figure.alt)) {
      issues.push({
        severity: "WARN",
        code: "FIGURE_ALT_MISSING",
        message: "Figure alt text is missing.",
        order,
      });
    }

    if (!hasText(block.figure.caption)) {
      issues.push({
        severity: "WARN",
        code: "FIGURE_CAPTION_MISSING",
        message: "Figure caption is missing.",
        order,
      });
    }

    if (!hasText(block.figure.credit)) {
      issues.push({
        severity: "WARN",
        code: "FIGURE_CREDIT_MISSING",
        message: "Figure credit is missing.",
        order,
      });
    }
  }

  return issues;
}

function lintFigureLikeBlock(block: Record<string, unknown>, order: number): ContentLintIssue[] {
  const issues: ContentLintIssue[] = [];
  const figure = block.figure;
  if (!isRecord(figure)) {
    issues.push({
      severity: "ERROR",
      code: "FIGURE_PAYLOAD_INVALID",
      message: "Figure block payload is invalid.",
      order,
    });
    return issues;
  }

  const url = typeof figure.url === "string" ? figure.url : "";
  const alt = typeof figure.alt === "string" ? figure.alt : "";
  const caption = typeof figure.caption === "string" ? figure.caption : "";
  const credit = typeof figure.credit === "string" ? figure.credit : "";

  if (!hasText(url) || !isValidUrl(url)) {
    issues.push({
      severity: "ERROR",
      code: "FIGURE_URL_INVALID",
      message: "Figure block must contain a valid image URL.",
      order,
    });
  }
  if (!hasText(alt)) {
    issues.push({
      severity: "WARN",
      code: "FIGURE_ALT_MISSING",
      message: "Figure alt text is missing.",
      order,
    });
  }
  if (!hasText(caption)) {
    issues.push({
      severity: "WARN",
      code: "FIGURE_CAPTION_MISSING",
      message: "Figure caption is missing.",
      order,
    });
  }
  if (!hasText(credit)) {
    issues.push({
      severity: "WARN",
      code: "FIGURE_CREDIT_MISSING",
      message: "Figure credit is missing.",
      order,
    });
  }

  return issues;
}

export function lintUnknownArticleBlocks(rawBlocks: unknown): ContentLintIssue[] {
  const issues: ContentLintIssue[] = [];

  if (!Array.isArray(rawBlocks)) {
    return [
      {
        severity: "ERROR",
        code: "BLOCKS_NOT_ARRAY",
        message: "Article blocks payload must be an array.",
      },
    ];
  }

  rawBlocks.forEach((block, order) => {
    if (!isRecord(block)) {
      issues.push({
        severity: "ERROR",
        code: "BLOCK_INVALID_OBJECT",
        message: "Block entry is not a valid object.",
        order,
      });
      return;
    }

    if (block.type === "figure") {
      issues.push(...lintFigureLikeBlock(block, order));
    }
  });

  const parsed = z.array(blockSchema).safeParse(rawBlocks);
  if (parsed.success) {
    issues.push(...lintArticleBlocks(parsed.data));
    return dedupeLintIssues(issues);
  }

  issues.push({
    severity: "ERROR",
    code: "BLOCKS_SCHEMA_INVALID",
    message: "Blocks do not match the content contract schema.",
  });

  return dedupeLintIssues(issues);
}

function dedupeLintIssues(issues: ContentLintIssue[]) {
  const seen = new Set<string>();
  const output: ContentLintIssue[] = [];

  for (const issue of issues) {
    const key = `${issue.code}:${issue.order ?? "na"}:${issue.message}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(issue);
  }

  return output;
}

