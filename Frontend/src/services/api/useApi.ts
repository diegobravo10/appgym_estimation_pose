import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiFetch } from './client';

/** GET con estado de carga y error; `reload` vuelve a pedir los datos. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let active = true;
    setLoading(true);
    apiFetch<T>(path)
      .then((value) => active && (setData(value), setError(null)))
      .catch(
        (caught) =>
          active && setError(caught instanceof ApiError ? caught : new ApiError(String(caught), 0)),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload, setData };
}
