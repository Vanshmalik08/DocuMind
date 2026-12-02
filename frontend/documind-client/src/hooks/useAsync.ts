import { useCallback, useEffect, useState } from "react";
import { getErrorMessage, isCanceled } from "../services/api";

type Settled<T> = {
  fetcher: unknown;
  version: number;
  data: T | undefined;
  error: string | null;
};

export type AsyncResult<T> = {
  /** Latest successful result. Kept while a newer request is loading so lists do not flash empty. */
  data: T | undefined;
  /** Message for the latest failed request, cleared as soon as a new request starts. */
  error: string | null;
  /** True while the request for the current `fetcher` has not settled. */
  loading: boolean;
  reload: () => void;
  /** Update the cached data without a round trip (for example after a delete). */
  mutate: (updater: (previous: T | undefined) => T | undefined) => void;
};

/**
 * The one data-fetching pattern used across the app.
 *
 * Pass a `fetcher` wrapped in useCallback: a new function identity starts a new
 * request and aborts the previous one. Nothing is set in the effect body, only
 * in promise callbacks, and an unmounted or superseded request is ignored, so
 * there are no stale responses and no state updates after unmount.
 */
export function useAsync<T>(fetcher: (signal: AbortSignal) => Promise<T>): AsyncResult<T> {
  const [version, setVersion] = useState(0);
  const [settled, setSettled] = useState<Settled<T>>({
    fetcher: null,
    version: -1,
    data: undefined,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => fetcher(controller.signal))
      .then(
        (data) => {
          if (controller.signal.aborted) return;
          setSettled({ fetcher, version, data, error: null });
        },
        (error: unknown) => {
          if (controller.signal.aborted || isCanceled(error)) return;
          setSettled((prev) => ({ fetcher, version, data: prev.data, error: getErrorMessage(error) }));
        },
      );
    return () => controller.abort();
  }, [fetcher, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const mutate = useCallback((updater: (previous: T | undefined) => T | undefined) => {
    setSettled((prev) => ({ ...prev, data: updater(prev.data) }));
  }, []);

  const loading = settled.fetcher !== fetcher || settled.version !== version;
  return { data: settled.data, error: loading ? null : settled.error, loading, reload, mutate };
}
