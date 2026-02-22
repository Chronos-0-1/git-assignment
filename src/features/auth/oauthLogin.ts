import { Capacitor } from "@capacitor/core";
import {
  loginWithAppleOAuth as loginWithAppleOAuthRequest,
  loginWithGoogleOAuth as loginWithGoogleOAuthRequest,
  type AuthResponseDTO,
} from "../../lib/api";
import { signInWithAppleNative } from "../../mobile/oauth/apple";
import { signInWithGoogleNative } from "../../mobile/oauth/google";

export function canUseNativeOAuth() {
  return Capacitor.isNativePlatform();
}

export async function loginWithAppleOAuthNative(): Promise<AuthResponseDTO> {
  const payload = await signInWithAppleNative();
  if (!payload) {
    throw new Error("Apple 로그인은 모바일 앱에서만 지원됩니다.");
  }

  return loginWithAppleOAuthRequest(payload);
}

export async function loginWithGoogleOAuthNative(): Promise<AuthResponseDTO> {
  const payload = await signInWithGoogleNative();
  if (!payload) {
    throw new Error("Google 로그인은 모바일 앱에서만 지원됩니다.");
  }

  return loginWithGoogleOAuthRequest(payload);
}
