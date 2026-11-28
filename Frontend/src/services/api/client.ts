/**
 * Cliente REST de APPGYM. Todas las rutas cuelgan de /api/v1 (ver PLAN_DESARROLLO_APPGYM.md §7).
 * La sesión viaja en cookies HttpOnly; el frontend nunca guarda tokens.
 */
export const API_BASE = '/api/v1';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init.body && !(init.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor de APPGYM.', 0, 'network');
  }
  // Sin backend, el proxy de Vite responde 5xx y el servidor estático devuelve index.html.
  const type = response.headers.get('content-type') ?? '';
  if (response.status >= 502 || type.includes('text/html'))
    throw new ApiError('El servidor de APPGYM no está disponible.', response.status, 'unavailable');
  const body = type.includes('application/json') ? await response.json() : null;
  if (!response.ok)
    throw new ApiError(body?.detail ?? `Error ${response.status}`, response.status, body?.code);
  return body as T;
}
