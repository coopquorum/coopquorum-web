"use client";

// Gives client components the services for this deployment: the treasury API,
// the description store and the phone hasher. With NEXT_PUBLIC_TREASURY_MOCK=1
// all three are in memory (end-to-end tests, offline development); otherwise
// they are Stellar RPC and the SMS bot. Next.js inlines the flag at build
// time, so a production build never loads the mock chunks.

import { createContext, useContext, useEffect, useState } from "react";
import { appConfig } from "./config";
import type { DescriptionStore, PhoneHasher } from "./services";
import type { TreasuryApi } from "./stellar";

export interface Services {
  api: TreasuryApi;
  store: DescriptionStore;
  phone: PhoneHasher;
}

interface TreasuryContextValue {
  services: Services | null;
  error: string | null;
}

const TreasuryContext = createContext<TreasuryContextValue>({ services: null, error: null });

declare global {
  interface Window {
    /** Present only in the mock build: lets end-to-end tests move time. */
    __coopquorumMock?: { advance(secs: number): void };
  }
}

async function createServices(): Promise<Services> {
  if (process.env.NEXT_PUBLIC_TREASURY_MOCK === "1") {
    const [{ createMockTreasuryApi, MOCK_DESCRIPTIONS }, { createMockDescriptionStore, createMockPhoneHasher }] =
      await Promise.all([import("./mock-treasury"), import("./mock-services")]);
    const api = createMockTreasuryApi({ latencyMs: 300 });
    window.__coopquorumMock = { advance: (secs) => api.advance(BigInt(secs)) };
    return {
      api,
      store: createMockDescriptionStore(MOCK_DESCRIPTIONS.map(({ title, body }) => ({ title, body }))),
      phone: createMockPhoneHasher(),
    };
  }
  const config = appConfig();
  const [{ createTreasuryApi }, { httpDescriptionStore, httpPhoneHasher }] = await Promise.all([
    import("./stellar"),
    import("./services"),
  ]);
  return {
    api: createTreasuryApi(config),
    store: httpDescriptionStore(config.apiUrl),
    phone: httpPhoneHasher(config.apiUrl),
  };
}

export function TreasuryProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<TreasuryContextValue>({ services: null, error: null });

  useEffect(() => {
    let live = true;
    createServices().then(
      (services) => live && setValue({ services, error: null }),
      (e: unknown) => live && setValue({ services: null, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      live = false;
    };
  }, []);

  return <TreasuryContext.Provider value={value}>{children}</TreasuryContext.Provider>;
}

/** Provides ready-made services: unit tests. */
export function StaticTreasuryProvider({ services, children }: { services: Services; children: React.ReactNode }) {
  return <TreasuryContext.Provider value={{ services, error: null }}>{children}</TreasuryContext.Provider>;
}

export function useTreasury(): TreasuryContextValue {
  return useContext(TreasuryContext);
}

/** The services inside a `TreasuryGate`, where they are always ready. */
export function useServices(): Services {
  const { services } = useContext(TreasuryContext);
  if (!services) throw new Error("useServices() must be used inside <TreasuryGate>.");
  return services;
}

/** The treasury API inside a `TreasuryGate`. */
export function useApi(): TreasuryApi {
  return useServices().api;
}
