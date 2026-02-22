const CLIENT_ID_STORAGE_KEY = "arte_client_id";
const CLIENT_ID_PATTERN = /^[a-zA-Z0-9._:-]{8,120}$/;

let clientIdCache: string | null = null;

function createClientId() {
  const generated =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `c_${generated}`;
}

function normalizeClientId(value: string | null | undefined) {
  if (!value) return null;
  const normalized = value.trim();
  if (!CLIENT_ID_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

export function getOrCreateClientId() {
  if (clientIdCache) {
    return clientIdCache;
  }

  if (typeof window === "undefined") {
    clientIdCache = "c_server";
    return clientIdCache;
  }

  try {
    const stored = normalizeClientId(window.localStorage.getItem(CLIENT_ID_STORAGE_KEY));
    if (stored) {
      clientIdCache = stored;
      return stored;
    }

    const created = createClientId();
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, created);
    clientIdCache = created;
    return created;
  } catch {
    const fallback = createClientId();
    clientIdCache = fallback;
    return fallback;
  }
}
