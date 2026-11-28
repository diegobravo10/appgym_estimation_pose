import { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api/client';
import type { Health } from '../../services/api/types';

export type ServerState = 'checking' | 'offline' | Health['engine']['state'];

/** Estado del servidor y del motor de análisis; consulta de nuevo mientras carga. */
export function useHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  const [state, setState] = useState<ServerState>('checking');

  useEffect(() => {
    let timer: number | undefined;
    let active = true;
    const check = () =>
      apiFetch<Health>('/health')
        .then((value) => {
          if (!active) return;
          setHealth(value);
          setState(value.engine.state);
          if (value.engine.state === 'loading' || value.engine.state === 'idle')
            timer = window.setTimeout(check, 2000);
        })
        .catch(() => {
          if (!active) return;
          setState('offline');
          timer = window.setTimeout(check, 5000);
        });
    check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  return { health, state };
}

export const SERVER_LABEL: Record<ServerState, { text: string; tone: string }> = {
  checking: { text: 'Comprobando servidor', tone: 'loading' },
  offline: { text: 'Servidor sin conexión', tone: 'error' },
  idle: { text: 'Motor en espera', tone: 'warn' },
  loading: { text: 'Cargando modelos', tone: 'warn loading' },
  ready: { text: 'Motor listo', tone: 'ok' },
  error: { text: 'Motor con error', tone: 'error' },
};
