import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data for a screen. Keeps the last data while reloading (pull-to-refresh), ignores answers that arrive
 * after the screen closed, and exposes `setData` for screens that update the data themselves (e.g. after enrolling).
 */
export function useResource<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const alive = useRef(true);
  useEffect(() => () => {
    alive.current = false;
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);

  const run = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const id = ++latest.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const value = await load();
      if (alive.current && id === latest.current) {
        setData(value);
        setError(null);
      }
    } catch (e) {
      if (alive.current && id === latest.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (alive.current && id === latest.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [load]);

  useEffect(() => {
    void run('initial');
  }, [run]);

  return {
    data,
    error,
    loading,
    refreshing,
    setData,
    reload: useCallback(() => run('initial'), [run]),
    refresh: useCallback(() => run('refresh'), [run]),
    /** Reload without spinners (e.g. when the screen comes back into view). */
    revalidate: useCallback(() => run('silent'), [run]),
  };
}
