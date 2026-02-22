import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  deleteMe,
  getMe,
  login as loginRequest,
  loginWithAppleOAuth as loginWithAppleOAuthRequest,
  loginWithGoogleOAuth as loginWithGoogleOAuthRequest,
  logout as logoutRequest,
  requestMagicLink as requestMagicLinkRequest,
  signup as signupRequest,
  startAccountDelete,
  verifyMagicLink as verifyMagicLinkRequest,
  type AuthUserDTO,
} from "../../lib/api";
import { ApiClientError } from "../../lib/apiClient";
import { setApiUnauthorizedHandler } from "../../lib/apiClient";
import { clearAuthTokens, getToken, setAuthTokens } from "../../lib/auth/tokenStorage";
import {
  getIapAdapter,
  isIapFeatureEnabled,
  isNativeIapRuntimeSupported,
} from "../../lib/iap/adapter";
import { trackEvent } from "../../lib/analytics";
import { isCancelledOAuthError } from "../../mobile/oauth/errors";
import { signInWithAppleNative } from "../../mobile/oauth/apple";
import { signInWithGoogleNative } from "../../mobile/oauth/google";

interface AuthContextValue {
  user: AuthUserDTO | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signup: (email: string, password: string, options?: { website?: string }) => Promise<AuthUserDTO>;
  login: (email: string, password: string) => Promise<AuthUserDTO>;
  loginWithAppleOAuth: () => Promise<AuthUserDTO>;
  loginWithGoogleOAuth: () => Promise<AuthUserDTO>;
  requestMagicLink: (email: string) => Promise<void>;
  loginWithMagicLink: (token: string) => Promise<AuthUserDTO>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<AuthUserDTO>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(user: { id: string; email: string; emailVerified?: boolean }): AuthUserDTO {
  return { id: user.id, email: user.email, emailVerified: user.emailVerified };
}

async function syncRevenueCatLogIn(userId: string) {
  if (!isIapFeatureEnabled() || !isNativeIapRuntimeSupported()) {
    return;
  }

  try {
    const adapter = getIapAdapter();
    await adapter.logIn(userId);
  } catch {
    // Keep auth flow stable even when IAP is not configured.
  }
}

async function syncRevenueCatLogOut() {
  if (!isIapFeatureEnabled() || !isNativeIapRuntimeSupported()) {
    return;
  }

  try {
    const adapter = getIapAdapter();
    await adapter.logOut();
  } catch {
    // Keep auth flow stable even when IAP is not configured.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSessionState = useCallback(async () => {
    await clearAuthTokens();
    await syncRevenueCatLogOut();
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await getMe();
    if (!me) {
      throw new Error("Not authenticated.");
    }
    const mapped = toAuthUser(me);
    setUser(mapped);
    await syncRevenueCatLogIn(mapped.id);
    return mapped;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginRequest({ email, password });
    await setAuthTokens({
      accessToken: result.token,
      refreshToken: result.refreshToken ?? null,
    });
    const mapped = toAuthUser(result.user);
    setUser(mapped);
    await syncRevenueCatLogIn(mapped.id);
    void trackEvent("login_success", {
      method: "password",
      userType: "authenticated",
    });
    return mapped;
  }, []);

  const loginWithAppleOAuth = useCallback(async () => {
    try {
      const oauthPayload = await signInWithAppleNative();
      if (!oauthPayload) {
        throw new Error("Apple 로그인은 모바일 앱에서만 지원됩니다.");
      }

      const result = await loginWithAppleOAuthRequest(oauthPayload);
      await setAuthTokens({
        accessToken: result.token,
        refreshToken: result.refreshToken ?? null,
      });
      const mapped = toAuthUser(result.user);
      setUser(mapped);
      await syncRevenueCatLogIn(mapped.id);
      void trackEvent("login_success", {
        method: "apple_oauth",
        userType: "authenticated",
      });
      return mapped;
    } catch (error) {
      if (isCancelledOAuthError(error)) {
        throw new Error("로그인을 취소했어요.");
      }
      throw error;
    }
  }, []);

  const loginWithGoogleOAuth = useCallback(async () => {
    try {
      const oauthPayload = await signInWithGoogleNative();
      if (!oauthPayload) {
        throw new Error("Google 로그인은 모바일 앱에서만 지원됩니다.");
      }

      const result = await loginWithGoogleOAuthRequest(oauthPayload);
      await setAuthTokens({
        accessToken: result.token,
        refreshToken: result.refreshToken ?? null,
      });
      const mapped = toAuthUser(result.user);
      setUser(mapped);
      await syncRevenueCatLogIn(mapped.id);
      void trackEvent("login_success", {
        method: "google_oauth",
        userType: "authenticated",
      });
      return mapped;
    } catch (error) {
      if (isCancelledOAuthError(error)) {
        throw new Error("로그인을 취소했어요.");
      }
      throw error;
    }
  }, []);

  const signup = useCallback(async (email: string, password: string, options?: { website?: string }) => {
    const result = await signupRequest({ email, password, website: options?.website });
    await setAuthTokens({
      accessToken: result.token,
      refreshToken: result.refreshToken ?? null,
    });
    const mapped = toAuthUser(result.user);
    setUser(mapped);
    await syncRevenueCatLogIn(mapped.id);
    void trackEvent("signup_success", {
      method: "password",
      userType: "authenticated",
    });
    return mapped;
  }, []);

  const requestMagicLink = useCallback(async (email: string) => {
    await requestMagicLinkRequest({ email });
  }, []);

  const loginWithMagicLink = useCallback(async (token: string) => {
    const result = await verifyMagicLinkRequest({ token });
    await setAuthTokens({
      accessToken: result.sessionToken,
      refreshToken: result.refreshToken ?? null,
    });
    const mapped = toAuthUser(result.user);
    setUser(mapped);
    await syncRevenueCatLogIn(mapped.id);
    void trackEvent("login_success", {
      method: "magic_link",
      userType: "authenticated",
    });
    return mapped;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      await clearSessionState();
    }
  }, [clearSessionState]);

  const deleteAccount = useCallback(async () => {
    try {
      try {
        await startAccountDelete();
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 404) {
          await deleteMe();
        } else {
          throw error;
        }
      }
    } finally {
      await clearSessionState();
    }
  }, [clearSessionState]);

  useEffect(() => {
    setApiUnauthorizedHandler(() => {
      setUser(null);
      void syncRevenueCatLogOut();
    });

    return () => {
      setApiUnauthorizedHandler(undefined);
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      const existingToken = await getToken();
      if (!existingToken) {
        if (mounted) setIsLoading(false);
        return;
      }

      try {
        await refreshMe();
      } catch {
        await clearSessionState();
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void bootstrap();

    return () => {
      mounted = false;
    };
  }, [clearSessionState, refreshMe]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      signup,
      login,
      loginWithAppleOAuth,
      loginWithGoogleOAuth,
      requestMagicLink,
      loginWithMagicLink,
      logout,
      refreshMe,
      deleteAccount,
    }),
    [
      deleteAccount,
      isLoading,
      login,
      loginWithAppleOAuth,
      loginWithGoogleOAuth,
      loginWithMagicLink,
      logout,
      refreshMe,
      requestMagicLink,
      signup,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
