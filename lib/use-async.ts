"use client";

import { useCallback, useEffect, useState } from "react";

export interface AsyncState<T> {
  /** The latest result; kept while a newer load runs. */
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Runs the load again, for a "Try again" button or after a write. */
  reload: () => void;
}

interface Settled<T> {
  request: string | null;
  data: T | undefined;
  error: unknown;
}

const ids = new WeakMap<object, number>();
let nextId = 0;

/** A string that changes whenever any input changes; objects by identity. */
export function inputsKey(values: readonly unknown[]): string {
  return values
    .map((v) => {
      if (typeof v === "bigint") return `${v}n`;
      if ((typeof v === "object" && v !== null) || typeof v === "function") {
        let id = ids.get(v);
        if (id === undefined) {
          id = nextId++;
          ids.set(v, id);
        }
        return `#${id}`;
      }
      return JSON.stringify(v) ?? "undefined";
    })
    .join("|");
}

/**
 * Runs `load` when `ready` is true and whenever `deps` change. Each run is
 * named by the key of its inputs; the hook is loading until the result for
 * the current key arrives, so a slower, older run never shows as current.
 */
export function useAsync<T>(load: () => Promise<T>, deps: readonly unknown[], ready = true): AsyncState<T> {
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  const request = inputsKey([ready, tick, ...deps]);
  const [settled, setSettled] = useState<Settled<T>>({ request: null, data: undefined, error: undefined });

  useEffect(() => {
    if (!ready) return;
    let live = true;
    load().then(
      (data) => {
        if (live) setSettled({ request, data, error: undefined });
      },
      (error: unknown) => {
        if (live) setSettled((s) => ({ request, data: s.data, error }));
      },
    );
    return () => {
      live = false;
    };
    // `load` is recreated each render; `request` changes with everything it reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const current = settled.request === request;
  return {
    data: settled.data,
    error: current ? settled.error : undefined,
    loading: ready && !current,
    reload,
  };
}
