import type { APIRequestContext } from "@playwright/test";

const DEFAULT_E2E_BACKEND_URL = "http://127.0.0.1:3001";

export interface PublicArticle {
  slug: string;
  title: string;
}

export interface TestUserSession {
  email: string;
  password: string;
  token: string;
  userId: string;
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

interface ApiDataPayload<T> {
  data?: T;
}

interface SignupData {
  token?: string;
  user?: {
    id?: string;
    email?: string;
  };
}

interface LoginData {
  token?: string;
  user?: {
    id?: string;
    email?: string;
  };
}

interface ArticlesListItem {
  slug?: string;
}

interface ArticlesListPayload {
  items?: ArticlesListItem[];
}

interface ArticleDetailPayload {
  data?: {
    slug?: string;
    title?: string;
  };
}

function randomSuffix() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getE2EBackendUrl() {
  return process.env.E2E_BACKEND_URL?.trim() || DEFAULT_E2E_BACKEND_URL;
}

export function makeE2EUserCredentials() {
  const suffix = randomSuffix();
  return {
    email: `e2e_${suffix}@example.com`,
    password: "E2E_password_123!",
  };
}

async function readJson<T>(response: { json: () => Promise<unknown> }) {
  const payload = (await response.json()) as T;
  return payload;
}

export async function createUserSession(
  request: APIRequestContext,
): Promise<TestUserSession> {
  const backendBaseUrl = getE2EBackendUrl();
  const credentials = makeE2EUserCredentials();

  const signupResponse = await request.post(`${backendBaseUrl}/api/auth/signup`, {
    data: {
      email: credentials.email,
      password: credentials.password,
      website: "",
    },
  });

  if (signupResponse.status() === 200) {
    const payload = await readJson<ApiDataPayload<SignupData>>(signupResponse);
    const token = payload.data?.token?.trim();
    const userId = payload.data?.user?.id?.trim();
    if (!token || !userId) {
      throw new Error("signup succeeded without token/user id");
    }
    return {
      email: credentials.email,
      password: credentials.password,
      token,
      userId,
    };
  }

  if (signupResponse.status() !== 409) {
    const payload = await readJson<ApiErrorPayload>(signupResponse);
    const message = payload.error?.message || "signup failed";
    throw new Error(`signup failed with status ${signupResponse.status()}: ${message}`);
  }

  const loginResponse = await request.post(`${backendBaseUrl}/api/auth/login`, {
    data: {
      email: credentials.email,
      password: credentials.password,
    },
  });

  if (loginResponse.status() !== 200) {
    throw new Error(`login fallback failed with status ${loginResponse.status()}`);
  }

  const loginPayload = await readJson<ApiDataPayload<LoginData>>(loginResponse);
  const token = loginPayload.data?.token?.trim();
  const userId = loginPayload.data?.user?.id?.trim();
  if (!token || !userId) {
    throw new Error("login fallback succeeded without token/user id");
  }

  return {
    email: credentials.email,
    password: credentials.password,
    token,
    userId,
  };
}

export async function fetchPublicArticle(
  request: APIRequestContext,
): Promise<PublicArticle> {
  const backendBaseUrl = getE2EBackendUrl();
  const listResponse = await request.get(
    `${backendBaseUrl}/api/articles?page=1&pageSize=20&sort=newest`,
  );
  if (listResponse.status() !== 200) {
    throw new Error(`articles list failed with status ${listResponse.status()}`);
  }

  const payload = await readJson<ArticlesListPayload>(listResponse);
  const items = payload.items ?? [];
  if (items.length === 0) {
    throw new Error("articles list returned no items");
  }

  for (const item of items) {
    const slug = item.slug?.trim();
    if (!slug) continue;

    const detailResponse = await request.get(
      `${backendBaseUrl}/api/articles/${encodeURIComponent(slug)}`,
    );
    if (detailResponse.status() !== 200) {
      continue;
    }

    const detailPayload = await readJson<ArticleDetailPayload>(detailResponse);
    const detailSlug = detailPayload.data?.slug?.trim();
    const title = detailPayload.data?.title?.trim();

    if (!detailSlug || !title) {
      continue;
    }

    return {
      slug: detailSlug,
      title,
    };
  }

  throw new Error("no publicly accessible article detail found");
}

export function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
