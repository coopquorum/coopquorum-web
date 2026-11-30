"use client";

import { useCallback, useState } from "react";

export type TxState = { status: "idle" } | { status: "pending" } | { status: "done" } | { status: "error"; error: unknown };

/**
 * Runs one write at a time and tracks it for a `TxStatus`. `run` resolves to
 * the write's result, or undefined when it failed (the error is in `state`).
 */
export function useTx() {
  const [state, setState] = useState<TxState>({ status: "idle" });
  const run = useCallback(async <T,>(write: () => Promise<T>): Promise<T | undefined> => {
    setState({ status: "pending" });
    try {
      const result = await write();
      setState({ status: "done" });
      return result;
    } catch (error) {
      setState({ status: "error", error });
      return undefined;
    }
  }, []);
  const reset = useCallback(() => setState({ status: "idle" }), []);
  return { state, run, reset, pending: state.status === "pending" };
}
