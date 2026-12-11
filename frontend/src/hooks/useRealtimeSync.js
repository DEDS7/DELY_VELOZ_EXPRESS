import { useEffect, useRef } from 'react';
import api from '../api/axios';

export default function useRealtimeSync(onSync, intervalMs = 8000) {
  const syncRef = useRef(onSync);
  syncRef.current = onSync;

  useEffect(() => {
    const token = localStorage.getItem('dv_token');
    if (!token) return undefined;

    let debounceTimer = null;
    const trigger = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        syncRef.current?.();
      }, 150);
    };

    const base = String(api.defaults.baseURL || '').replace(/\/$/, '');
    const es = new EventSource(`${base}/operaciones/eventos?token=${encodeURIComponent(token)}`);
    es.onmessage = trigger;

    const onFocus = () => trigger();
    window.addEventListener('focus', onFocus);

    const poll = setInterval(() => {
      syncRef.current?.();
    }, intervalMs);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      es.close();
      window.removeEventListener('focus', onFocus);
      clearInterval(poll);
    };
  }, [intervalMs]);
}
