import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getMyEntitlements, type EntitlementItemDTO } from "../../lib/api";
import { ApiClientError } from "../../lib/apiClient";
import { useAuth } from "../auth/AuthProvider";

const ENTITLEMENTS_CACHE_MS = 30_000;

interface RefreshEntitlementsOptions {
  force?: boolean;
  sync?: boolean;
}

interface EntitlementsContextValue {
  entitlements: EntitlementItemDTO[];
  loading: boolean;
  error: string | null;
  lastFetchedAt: number | null;
  refreshEntitlements: (
    options?: RefreshEntitlementsOptions,
  ) => Promise<EntitlementItemDTO[]>;
}

const EntitlementsContext = createContext<EntitlementsContextValue | null>(null);

function asErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Failed to load entitlements.";
}

export function EntitlementsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  const [entitlements, setEntitlements] = useState<EntitlementItemDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);
  const entitlementsRef = useRef<EntitlementItemDTO[]>([]);
  const lastFetchedAtRef = useRef<number | null>(null);

  useEffect(() => {
    entitlementsRef.current = entitlements;
  }, [entitlements]);

  useEffect(() => {
    lastFetchedAtRef.current = lastFetchedAt;
  }, [lastFetchedAt]);

  const resetEntitlements = useCallback(() => {
    setEntitlements([]);
    setError(null);
    setLastFetchedAt(null);
    lastFetchedAtRef.current = null;
  }, []);

  const refreshEntitlements = useCallback(
    async (options: RefreshEntitlementsOptions = {}) => {
      if (!isAuthenticated || !user) {
        resetEntitlements();
        return [];
      }

      const now = Date.now();
      const shouldUseCache =
        !options.force &&
        typeof lastFetchedAtRef.current === "number" &&
        now - lastFetchedAtRef.current < ENTITLEMENTS_CACHE_MS;

      if (shouldUseCache) {
        return entitlementsRef.current;
      }

      setLoading(true);
      setError(null);

      try {
        const items = await getMyEntitlements({ sync: options.sync });
        const fetchedAt = Date.now();
        setEntitlements(items);
        setLastFetchedAt(fetchedAt);
        lastFetchedAtRef.current = fetchedAt;
        return items;
      } catch (requestError) {
        if (
          requestError instanceof ApiClientError &&
          requestError.status === 401
        ) {
          resetEntitlements();
          return [];
        }

        setError(asErrorMessage(requestError));
        return entitlementsRef.current;
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, resetEntitlements, user],
  );

  useEffect(() => {
    if (!isAuthenticated || !user) {
      resetEntitlements();
      return;
    }

    void refreshEntitlements({ force: true });
  }, [isAuthenticated, refreshEntitlements, resetEntitlements, user]);

  const value = useMemo<EntitlementsContextValue>(
    () => ({
      entitlements,
      loading,
      error,
      lastFetchedAt,
      refreshEntitlements,
    }),
    [entitlements, error, lastFetchedAt, loading, refreshEntitlements],
  );

  return (
    <EntitlementsContext.Provider value={value}>
      {children}
    </EntitlementsContext.Provider>
  );
}

export function useEntitlements() {
  const context = useContext(EntitlementsContext);
  if (!context) {
    throw new Error("useEntitlements must be used within EntitlementsProvider.");
  }
  return context;
}
