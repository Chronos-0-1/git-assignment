import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

function resolveSlackWebhookUrl() {
  const value = process.env.SLACK_WEBHOOK_URL?.trim();
  return value || null;
}

export function isSlackWebhookConfigured() {
  return Boolean(resolveSlackWebhookUrl());
}

export async function postSlackMessage(input: {
  text: string;
  blocks?: unknown[];
}) {
  const webhookUrl = resolveSlackWebhookUrl();
  if (!webhookUrl) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "SLACK_WEBHOOK_URL is required when alerts are enabled.",
    );
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      text: input.text,
      ...(input.blocks ? { blocks: input.blocks } : {}),
    }),
  });

  if (!response.ok) {
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "Failed to deliver Slack alert.",
    );
  }
}
