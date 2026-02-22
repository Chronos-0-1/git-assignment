import { useEffect, useState } from "react";
import { ApiClientError } from "./apiClient";

function getInitialOnlineState() {
  if (typeof navigator === "undefined") {
    return true;
  }
  return navigator.onLine;
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(getInitialOnlineState);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}

export function isLikelyNetworkError(error: unknown) {
  if (error instanceof ApiClientError) {
    return false;
  }
  return error instanceof TypeError;
}
