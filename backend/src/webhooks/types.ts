export interface VerifiedWebhookEvent {
  provider: string;
  eventId: string;
  eventType: string;
  payload: unknown;
}

export interface WebhookVerifyInput {
  rawBody: string;
  headers: Headers;
}

export interface WebhookProviderVerifier {
  provider: string;
  verify(input: WebhookVerifyInput): Promise<VerifiedWebhookEvent>;
}
