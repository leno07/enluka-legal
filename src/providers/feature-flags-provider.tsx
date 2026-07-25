"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Client feature-flag context (Milestone 2A).
 *
 * Holds ONLY the allow-listed, client-safe flag booleans computed server-side by
 * `getClientSafeFlags()` and passed down from the root layout. It never contains
 * environment variable names, secrets or internal configuration, and it is a
 * presentation aid only — it must never be used in place of a server-side RBAC
 * or tenant check.
 */
type ClientFlags = Record<string, boolean>;

const FeatureFlagsContext = createContext<ClientFlags>({});

export function FeatureFlagsProvider({
  flags,
  children,
}: {
  flags: ClientFlags;
  children: ReactNode;
}) {
  return (
    <FeatureFlagsContext.Provider value={flags}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

/** Read a single client-safe flag; unknown flags are treated as OFF. */
export function useFeatureFlag(key: string): boolean {
  const flags = useContext(FeatureFlagsContext);
  return flags[key] === true;
}

export function useFeatureFlags(): ClientFlags {
  return useContext(FeatureFlagsContext);
}
