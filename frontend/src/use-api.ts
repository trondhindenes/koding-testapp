import { useEffect, useState } from "react";

export type ApiState<T> =
  | { status: "loading" }
  | { status: "loaded"; data: T }
  | { status: "failed"; error: unknown };

/**
 * Calls `load` when the component mounts and whenever `key` changes, and tracks the result.
 * A response that arrives after the key has changed is ignored.
 */
export function useApi<T>(load: () => Promise<T>, key: string): ApiState<T> {
  const [state, setState] = useState<ApiState<T>>({ status: "loading" });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` identifies what `load` fetches.
  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    load().then(
      (data) => current && setState({ status: "loaded", data }),
      (error: unknown) => current && setState({ status: "failed", error }),
    );
    return () => {
      current = false;
    };
  }, [key]);

  return state;
}
