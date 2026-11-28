import { AlertCircle, ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import { ApiError } from '../../services/api/client';

/** Solo se permiten redirecciones internas tras iniciar sesión. */
function safeNext(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/app';
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register, status } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  if (status === 'authenticated') return <Navigate to={next} replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    setError('');
    if (!isLogin && password.length < 10)
      return setError('La contraseña debe tener al menos 10 caracteres.');
    setBusy(true);
    try {
      if (isLogin) await login(email, password);
      else
        await register({
          name: String(form.get('name') ?? '').trim(),
          email,
          password,
          bodyDataConsent: form.get('consent') === 'on',
        });
      navigate(next, { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.code === 'unavailable' || caught.code === 'network'
            ? 'El servidor de APPGYM no está disponible. Inícialo con: cd Backend && uvicorn app.main:app'
            : caught.message
          : 'No se pudo completar la operación.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth">
      <div className="auth-art">
        <img src="/videos/reference/sentadilla/frontal.jpg" alt="" />
        <span className="eyebrow on-dark">APPGYM</span>
        <h2>{isLogin ? 'Bienvenido de vuelta.' : 'Cada repetición cuenta.'}</h2>
        <p>Correcciones en vivo, historial de tus sesiones y progreso por ejercicio.</p>
      </div>
      <div className="auth-form">
        <div className="page-enter">
          <h1>{isLogin ? 'Inicia sesión' : 'Crea tu cuenta'}</h1>
          <p>
            {isLogin
              ? 'Accede a tus evaluaciones y tu progreso.'
              : 'Guarda tus evaluaciones y sigue tu progreso.'}
          </p>
          <form onSubmit={submit}>
            {!isLogin && (
              <label className="field">
                Nombre
                <input className="input" name="name" autoComplete="name" required maxLength={80} />
              </label>
            )}
            <label className="field">
              Correo electrónico
              <input
                className="input"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
            <label className="field">
              Contraseña
              <input
                className="input"
                name="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={isLogin ? undefined : 10}
                placeholder={isLogin ? undefined : 'Mínimo 10 caracteres'}
              />
            </label>
            {!isLogin && (
              <label className="checkbox">
                <input name="consent" type="checkbox" required />
                <span>
                  Acepto que APPGYM procese los puntos de mi cuerpo detectados en la imagen para
                  evaluar mi técnica. Las imágenes se analizan y se descartan; los videos subidos se
                  borran al terminar.
                </span>
              </label>
            )}
            {error && (
              <p className="alert error" role="alert">
                <AlertCircle size={16} /> {error}
              </p>
            )}
            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
              {busy ? 'Procesando…' : isLogin ? 'Iniciar sesión' : 'Crear cuenta'}{' '}
              <ArrowRight size={18} />
            </button>
          </form>
          <small>
            {isLogin ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
            <Link
              to={`${isLogin ? '/registro' : '/iniciar-sesion'}?next=${encodeURIComponent(next)}`}
            >
              {isLogin ? 'Regístrate' : 'Inicia sesión'}
            </Link>
          </small>
        </div>
      </div>
    </section>
  );
}
