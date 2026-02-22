export class OAuthCancelledError extends Error {
  constructor() {
    super("OAUTH_CANCELLED");
    this.name = "OAuthCancelledError";
  }
}

function normalizeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }
  if (typeof error === "string") {
    return error.toLowerCase();
  }
  return "";
}

export function isCancelledOAuthError(error: unknown) {
  if (error instanceof OAuthCancelledError) {
    return true;
  }

  const message = normalizeErrorMessage(error);
  if (!message) {
    return false;
  }

  return (
    message.includes("cancel") ||
    message.includes("canceled") ||
    message.includes("cancelled") ||
    message.includes("user cancelled") ||
    message.includes("user canceled")
  );
}
