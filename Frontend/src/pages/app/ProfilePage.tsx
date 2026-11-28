import { AlertCircle, Check, LogOut, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import { setVoicePreference, voicePreference } from '../../features/analysis/voice';
import { formatDate } from '../../features/results/format';

export default function ProfilePage() {
  const { user, rename, logout, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [voice, setVoice] = useState(voicePreference());

  if (!user) return null;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      await rename(String(new FormData(event.currentTarget).get('name') ?? ''));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setError((caught as Error).message);
    }
  };

  const toggleVoice = () => {
    setVoicePreference(!voice);
    setVoice(!voice);
  };

  const remove = async () => {
    if (!window.confirm('Se eliminarán tu cuenta y todas tus evaluaciones. ¿Continuar?')) return;
    try {
      await deleteAccount();
      navigate('/', { replace: true });
    } catch (caught) {
      setError((caught as Error).message);
    }
  };

  return (
    <div className="page-enter">
      <header className="app-header">
        <div>
          <h1>Perfil</h1>
          <p>Miembro desde {formatDate(user.created_at)}.</p>
        </div>
      </header>
      <div className="profile-grid">
        <section className="card card-pad">
          <h2 className="step-title">Tus datos</h2>
          <form onSubmit={save}>
            <label className="field">
              Nombre
              <input
                className="input"
                name="name"
                defaultValue={user.name}
                required
                maxLength={80}
              />
            </label>
            <label className="field">
              Correo electrónico
              <input className="input" value={user.email} disabled />
            </label>
            {error && (
              <p className="alert error">
                <AlertCircle size={16} /> {error}
              </p>
            )}
            <button className="btn btn-dark" type="submit">
              {saved ? (
                <>
                  <Check size={16} /> Guardado
                </>
              ) : (
                'Guardar cambios'
              )}
            </button>
          </form>
        </section>
        <div className="stack">
          <section className="card card-pad">
            <h2 className="step-title">Preferencias</h2>
            <div className="toggle">
              <span>
                Correcciones por voz
                <small>Valor inicial al empezar un análisis</small>
              </span>
              <button
                className="switch"
                role="switch"
                aria-checked={voice}
                aria-label="Correcciones por voz"
                onClick={toggleVoice}
              />
            </div>
          </section>
          <section className="card card-pad">
            <h2 className="step-title">Privacidad</h2>
            <p className="muted" style={{ fontSize: 14 }}>
              Las imágenes de la cámara se analizan y se descartan. Los videos subidos se borran al
              terminar el análisis. Solo se guardan los resultados de cada repetición.
            </p>
            <div className="chips" style={{ marginTop: 16, gap: 10 }}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => void logout().then(() => navigate('/'))}
              >
                <LogOut size={15} /> Cerrar sesión
              </button>
              <button className="btn btn-danger btn-sm" onClick={remove}>
                <Trash2 size={15} /> Eliminar cuenta
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
