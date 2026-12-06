"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";

interface DedicatedModeContextValue {
  isDedicated: boolean;
  setDedicated: (val: boolean) => void;
  toggleDedicated: () => void;
  openInNewTab: (snapshotData?: Record<string, any>) => void;
  consumeNewTabSnapshot: () => Record<string, any> | null;
}

const DedicatedModeContext = createContext<DedicatedModeContextValue>({
  isDedicated: false,
  setDedicated: () => {},
  toggleDedicated: () => {},
  openInNewTab: () => {},
  consumeNewTabSnapshot: () => null,
});

const SNAPSHOT_STORAGE_KEY = "tcms_dedicated_tab_snapshot";

export function DedicatedModeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isDedicated, setIsDedicated] = useState(false);

  // Sync with ?dedicated=1 query param on mount or navigation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("dedicated") === "1") {
      setIsDedicated(true);
    } else if (!pathname?.startsWith("/letters")) {
      setIsDedicated(false);
    }
  }, [pathname]);

  const setDedicated = useCallback((val: boolean) => {
    setIsDedicated(val);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        if (val) {
          url.searchParams.set("dedicated", "1");
        } else {
          url.searchParams.delete("dedicated");
        }
        window.history.replaceState({}, "", url.toString());
      } catch {
        // ignore history error
      }
    }
  }, []);

  const toggleDedicated = useCallback(() => {
    setDedicated(!isDedicated);
  }, [isDedicated, setDedicated]);

  const openInNewTab = useCallback((snapshotData?: Record<string, any>) => {
    if (typeof window === "undefined") return;
    if (snapshotData) {
      try {
        localStorage.setItem(
          SNAPSHOT_STORAGE_KEY,
          JSON.stringify({
            path: window.location.pathname,
            savedAt: Date.now(),
            data: snapshotData,
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }
    const url = new URL(window.location.href);
    url.searchParams.set("dedicated", "1");
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  }, []);

  const consumeNewTabSnapshot = useCallback((): Record<string, any> | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Use only if recent (< 5 minutes) and matching route
      if (
        parsed?.data &&
        parsed?.path === window.location.pathname &&
        Date.now() - (parsed.savedAt || 0) < 5 * 60 * 1000
      ) {
        localStorage.removeItem(SNAPSHOT_STORAGE_KEY);
        return parsed.data;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  return (
    <DedicatedModeContext.Provider
      value={{
        isDedicated,
        setDedicated,
        toggleDedicated,
        openInNewTab,
        consumeNewTabSnapshot,
      }}
    >
      {children}
    </DedicatedModeContext.Provider>
  );
}

export function useDedicatedMode() {
  return useContext(DedicatedModeContext);
}
