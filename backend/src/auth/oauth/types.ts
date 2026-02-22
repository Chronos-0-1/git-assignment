export type OAuthProvider = "apple" | "google";

export interface VerifiedOAuthIdentity {
  provider: OAuthProvider;
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
}
