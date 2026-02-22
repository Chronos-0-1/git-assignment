import { Capacitor } from "@capacitor/core";
import { SignInWithApple } from "@capacitor-community/apple-sign-in";
import { OAuthCancelledError, isCancelledOAuthError } from "./errors";

export interface AppleOAuthPayload {
  idToken: string;
  email?: string;
  fullName?: {
    givenName?: string;
    familyName?: string;
  };
}

function resolveAppleConfig() {
  const clientId = import.meta.env.VITE_APPLE_OAUTH_CLIENT_ID?.trim() ?? "";
  const redirectURI = import.meta.env.VITE_APPLE_OAUTH_REDIRECT_URI?.trim() ?? "";

  if (!clientId || !redirectURI) {
    throw new Error("Apple OAuth is not configured.");
  }

  return {
    clientId,
    redirectURI,
  };
}

export function canUseAppleOAuth() {
  return Capacitor.isNativePlatform();
}

export async function signInWithAppleNative(): Promise<AppleOAuthPayload | null> {
  if (!canUseAppleOAuth()) {
    return null;
  }

  try {
    const { clientId, redirectURI } = resolveAppleConfig();
    const result = await SignInWithApple.authorize({
      clientId,
      redirectURI,
      scopes: "email name",
    });

    const idToken = result.response.identityToken?.trim();
    if (!idToken) {
      throw new Error("Apple OAuth did not return an identity token.");
    }

    return {
      idToken,
      email: result.response.email ?? undefined,
      fullName: {
        givenName: result.response.givenName ?? undefined,
        familyName: result.response.familyName ?? undefined,
      },
    };
  } catch (error) {
    if (isCancelledOAuthError(error)) {
      throw new OAuthCancelledError();
    }
    throw new Error("Apple 로그인에 실패했습니다.");
  }
}
