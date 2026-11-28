import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch } from '../../services/api/client';

export type User = { id: string; name: string; email: string; created_at: string };
type Status = 'loading' | 'anonymous' | 'authenticated';
type RegisterData = { name: string; email: string; password: string; bodyDataConsent: boolean };

type AuthValue = {
  status: Status;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  rename: (name: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

/** La sesión vive en una cookie HttpOnly que gestiona el backend; aquí solo se guarda el usuario. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>('loading');

  const signedIn = useCallback((me: User) => {
    setUser(me);
    setStatus('authenticated');
  }, []);
  const signedOut = useCallback(() => {
    setUser(null);
    setStatus('anonymous');
  }, []);

  useEffect(() => {
    apiFetch<User>('/me').then(signedIn).catch(signedOut);
  }, [signedIn, signedOut]);

  const value: AuthValue = {
    status,
    user,
    login: async (email, password) =>
      signedIn(
        await apiFetch<User>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }),
      ),
    register: async (data) =>
      signedIn(
        await apiFetch<User>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: data.name,
            email: data.email,
            password: data.password,
            consents: { body_data: data.bodyDataConsent },
          }),
        }),
      ),
    logout: async () => {
      await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
      signedOut();
    },
    rename: async (name) =>
      signedIn(await apiFetch<User>('/me', { method: 'PATCH', body: JSON.stringify({ name }) })),
    deleteAccount: async () => {
      await apiFetch('/me', { method: 'DELETE' });
      signedOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return value;
}
