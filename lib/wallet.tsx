"use client";

// The member's wallet. Real builds use Stellar Wallets Kit with the browser
// and mobile wallets members actually have (Freighter/Varial, xBull, Albedo,
// LOBSTR, Rabet, Hana); the kit is loaded only when someone connects. The
// mock build (NEXT_PUBLIC_TREASURY_MOCK=1) offers test accounts instead.
//
// The only thing stored in the browser is which wallet was chosen and its
// public address, so a reload does not ask again. No key ever passes through
// this app: the wallet signs.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { appConfig } from "./config";
import type { Signer } from "./stellar";

const STORAGE_KEY = "coopquorum.wallet";

export interface WalletValue {
  /** False until the page is interactive (and, in the mock build, the test accounts are loaded). */
  ready: boolean;
  address: string | null;
  connecting: boolean;
  error: string | null;
  /** Opens the wallet picker (real build). */
  connect(): Promise<void>;
  /** Test accounts, in the mock build only. */
  mockAccounts: readonly string[] | null;
  /** Acts as a test account (mock build). */
  connectAs(address: string): void;
  disconnect(): void;
  /** Signs with the connected wallet; null when not connected. */
  signer: Signer | null;
}

const MOCK = process.env.NEXT_PUBLIC_TREASURY_MOCK === "1";

/** An address that is never a member of the mock treasury. */
export const MOCK_OUTSIDER = "GCVR4CMRXP6DXTDCFSY3DCP5V6LT2G67Q52FL74EU7WCCYPEPNXWYYIK";

type Kit = typeof import("@creit.tech/stellar-wallets-kit/sdk").StellarWalletsKit;
let kitPromise: Promise<Kit> | null = null;

function loadKit(selectedWalletId?: string): Promise<Kit> {
  kitPromise ??= (async () => {
    const [{ StellarWalletsKit }, varial, xbull, albedo, lobstr, rabet, hana] = await Promise.all([
      import("@creit.tech/stellar-wallets-kit/sdk"),
      import("@creit.tech/stellar-wallets-kit/modules/varial"),
      import("@creit.tech/stellar-wallets-kit/modules/xbull"),
      import("@creit.tech/stellar-wallets-kit/modules/albedo"),
      import("@creit.tech/stellar-wallets-kit/modules/lobstr"),
      import("@creit.tech/stellar-wallets-kit/modules/rabet"),
      import("@creit.tech/stellar-wallets-kit/modules/hana"),
    ]);
    StellarWalletsKit.init({
      modules: [
        new varial.VarialModule(),
        new xbull.xBullModule(),
        new albedo.AlbedoModule(),
        new lobstr.LobstrModule(),
        new rabet.RabetModule(),
        new hana.HanaModule(),
      ],
      // The kit's Networks enum values are the passphrases themselves.
      network: appConfig().networkPassphrase as never,
      ...(selectedWalletId ? { selectedWalletId } : {}),
    });
    return StellarWalletsKit;
  })();
  return kitPromise;
}

interface Saved {
  walletId: string;
  address: string;
}

function readSaved(): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    if (v && typeof v.walletId === "string" && typeof v.address === "string" && /^G[A-Z2-7]{55}$/.test(v.address)) {
      return { walletId: v.walletId, address: v.address };
    }
  } catch {
    // Storage unavailable or corrupt: start disconnected.
  }
  return null;
}

const WalletContext = createContext<WalletValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mockAccounts, setMockAccounts] = useState<readonly string[] | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Restore after hydration, so the server and first client render match.
    const restored = readSaved();
    let live = true;
    Promise.resolve().then(() => {
      if (!live) return;
      if (restored) setSaved(restored);
      setMounted(true);
      if (MOCK) {
        void import("./mock-treasury").then((m) => live && setMockAccounts([...m.MOCK_MEMBERS, MOCK_OUTSIDER]));
      }
    });
    return () => {
      live = false;
    };
  }, []);

  const remember = useCallback((s: Saved | null) => {
    setSaved(s);
    try {
      if (s) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Not remembering is fine.
    }
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const kit = await loadKit();
      const { address } = await kit.authModal();
      remember({ walletId: kit.selectedModule.productId, address });
    } catch {
      setError("failed");
    } finally {
      setConnecting(false);
    }
  }, [remember]);

  const connectAs = useCallback((address: string) => remember({ walletId: "mock", address }), [remember]);

  const disconnect = useCallback(() => {
    if (saved && saved.walletId !== "mock") void loadKit().then((kit) => kit.disconnect()).catch(() => undefined);
    remember(null);
  }, [saved, remember]);

  const signer = useMemo<Signer | null>(() => {
    if (!saved) return null;
    if (saved.walletId === "mock") return { address: saved.address, signTransaction: async (xdr) => xdr };
    return {
      address: saved.address,
      signTransaction: async (xdr, opts) => {
        const kit = await loadKit(saved.walletId);
        kit.setWallet(saved.walletId);
        const { signedTxXdr } = await kit.signTransaction(xdr, opts);
        return signedTxXdr;
      },
    };
  }, [saved]);

  const value: WalletValue = {
    ready: mounted && (!MOCK || mockAccounts !== null),
    address: saved?.address ?? null,
    connecting,
    error,
    connect,
    mockAccounts,
    connectAs,
    disconnect,
    signer,
  };
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

/** Provides a fixed wallet: unit tests. */
export function StaticWalletProvider({ value, children }: { value: WalletValue; children: React.ReactNode }) {
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletValue {
  const v = useContext(WalletContext);
  if (!v) throw new Error("useWallet() must be used inside <WalletProvider>.");
  return v;
}
