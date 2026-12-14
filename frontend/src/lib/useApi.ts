'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export function useApi<T>(endpoint: string) {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    setState({ data: null, loading: true, error: null });
    api
      .get<T>(endpoint)
      .then((res) => active && setState({ data: res.data, loading: false, error: null }))
      .catch((e: Error) => active && setState({ data: null, loading: false, error: e.message }));
    return () => {
      active = false;
    };
  }, [endpoint]);

  return state;
}
