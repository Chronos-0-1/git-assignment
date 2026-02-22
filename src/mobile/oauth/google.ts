import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { OAuthCancelledError, isCancelledOAuthError } from "./errors";

let initialized = false;

export interface GoogleOAuthPayload {
  idToken: string;
  email?: string;
}

function resolveGoogleConfig() {
  const webClientId = import.meta.env.VITE_GOOGLE_OAUTH_WEB_CLIENT_ID?.trim() ?? "";
  const iOSClientId = import.meta.env.VITE_GOOGLE_OAUTH_IOS_CLIENT_ID?.trim() ?? "";

  if (!webClientId) {
    throw new Error("Google OAuth is not configured.");
  }

  return {
    webClientId,
    iOSClientId: iOSClientId || undefined,
  };
}

async function ensureInitialized() {
  if (initialized) {
    return;
  }

  const config = resolveGoogleConfig();
  await SocialLogin.initialize({
    google: {
      webClientId: config.webClientId,
      iOSClientId: config.iOSClientId,
      mode: "online",
    },
  });
  initialized = true;
}

export function canUseGoogleOAuth() {
  return Capacitor.isNativePlatform();
}

export async function signInWithGoogleNative(): Promise<GoogleOAuthPayload | null> {
  if (!canUseGoogleOAuth()) {
    return null;
  }

  try {
    await ensureInitialized();
    const response = await SocialLogin.login({
      provider: "google",
      options: {},
    });

    const result = response.result;
    if (result.responseType !== "online") {
      throw new Error("Google OAuth online response is required.");
    }

    const idToken = result.idToken?.trim();
    if (!idToken) {
      throw new Error("Google OAuth did not return an identity token.");
    }

    return {
      idToken,
      email: result.profile.email ?? undefined,
    };
  } catch (error) {
    if (isCancelledOAuthError(error)) {
      throw new OAuthCancelledError();
    }
    throw new Error("Google 로그인에 실패했습니다.");
  }
}
