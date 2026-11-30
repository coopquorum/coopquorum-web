"use client";

// Gives client components the `TreasuryApi` for this deployment. With
// NEXT_PUBLIC_TREASURY_MOCK=1 it is the in-memory mock (end-to-end tests,
// offline development); otherwise Stellar RPC. Next.js inlines the flag at
// build time, so a production build never loads the mock's chunk.

import { createContext, useContext, useEffect, useState } from "react";
import { appConfig } from "./config";
import type { TreasuryApi } from "./stellar";

interface TreasuryContextValue {
  api: TreasuryApi | null;
  error: string | null;
}

const TreasuryContext = createContext<TreasuryContextValue>({ api: null, error: null });

export function TreasuryProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<TreasuryContextValue>({ api: null, error: null });

  useEffect(() => {
    let live = true;
    (async (): Promise<TreasuryContextValue> => {
      try {
        if (process.env.NEXT_PUBLIC_TREASURY_MOCK === "1") {
          const { createMockTreasuryApi } = await import("./mock-treasury");
          return { api: createMockTreasuryApi({ latencyMs: 300 }), error: null };
        }
        const { createTreasuryApi } = await import("./stellar");
        return { api: createTreasuryApi(appConfig()), error: null };
      } catch (e) {
        return { api: null, error: e instanceof Error ? e.message : String(e) };
      }
    })().then((v) => {
      if (live) setValue(v);
    });
    return () => {
      live = false;
    };
  }, []);

  return <TreasuryContext.Provider value={value}>{children}</TreasuryContext.Provider>;
}

export function useTreasury(): TreasuryContextValue {
  return useContext(TreasuryContext);
}

/** Provides a ready-made API: unit tests and stories. */
export function StaticTreasuryProvider({ api, children }: { api: TreasuryApi; children: React.ReactNode }) {
  return <TreasuryContext.Provider value={{ api, error: null }}>{children}</TreasuryContext.Provider>;
}

/** The API inside a `TreasuryGate`, where it is always ready. */
export function useApi(): TreasuryApi {
  const { api } = useContext(TreasuryContext);
  if (!api) throw new Error("useApi() must be used inside <TreasuryGate>.");
  return api;
}
