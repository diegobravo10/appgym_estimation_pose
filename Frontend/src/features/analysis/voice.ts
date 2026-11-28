/**
 * Voz de APPGYM.
 *  1. Cartesia (voz natural) a través del backend: POST /api/v1/tts devuelve un MP3.
 *     Las frases llegan en partes cortas ("3.", "¡Bien!") que se generan antes de empezar,
 *     así que en la sesión suenan sin esperar a la red.
 *  2. Si el servidor no tiene Cartesia o falla, la Web Speech API del navegador.
 *
 * Se usa un único <audio> que se "desbloquea" con el clic de Empezar: iOS solo deja
 * reproducir sonido en un elemento que ya sonó durante un gesto del usuario.
 */
import { API_BASE } from '../../services/api/client';

const synth = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

const PREF = 'appgym.voice';
export const voicePreference = () => localStorage.getItem(PREF) !== 'off';
export const setVoicePreference = (on: boolean) => localStorage.setItem(PREF, on ? 'on' : 'off');

// ---------------------------------------------------------------- voz del navegador
export type VoiceStatus = 'unsupported' | 'no-voices' | 'no-spanish' | 'ok';

/** Voces del sistema; cargan de forma asíncrona (se espera `voiceschanged` hasta 2 s). */
export function checkBrowserVoices(): Promise<VoiceStatus> {
  const s = synth();
  if (!s) return Promise.resolve('unsupported');
  const result = (): VoiceStatus => {
    const voices = s.getVoices();
    if (!voices.length) return 'no-voices';
    return voices.some((v) => /^es([-_]|$)/i.test(v.lang)) ? 'ok' : 'no-spanish';
  };
  if (s.getVoices().length) return Promise.resolve(result());
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener('voiceschanged', done);
      window.clearTimeout(timer);
      resolve(result());
    };
    const timer = window.setTimeout(done, 2000);
    s.addEventListener('voiceschanged', done);
  });
}

export const VOICE_HELP: Record<Exclude<VoiceStatus, 'ok'>, string> = {
  unsupported: 'Este navegador no tiene síntesis de voz.',
  'no-voices':
    'Tu navegador no tiene voces instaladas. En Linux pasa con Firefox instalado como snap: usa Chrome o Firefox desde .deb/Flatpak, o configura Cartesia en el servidor.',
  'no-spanish': 'No hay una voz en español instalada; se usará otra voz disponible.',
};

function speakBrowser(text: string) {
  const s = synth();
  if (!s) return;
  if (s.speaking || s.pending) s.cancel();
  s.resume(); // Chrome a veces deja la cola en pausa
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = s.getVoices().find((v) => /^es([-_]|$)/i.test(v.lang));
  utterance.lang = voice?.lang ?? 'es-ES';
  if (voice) utterance.voice = voice;
  s.speak(utterance);
}

// ---------------------------------------------------------------- Cartesia
let cartesia: 'unknown' | 'on' | 'off' = 'unknown';
const clips = new Map<string, Promise<string | null>>(); // texto → URL del MP3
const SILENCE = '/audio/silencio.mp3';
let player: HTMLAudioElement | null = null;
let request = 0;

const audio = () => (player ??= new Audio());

export function setServerVoice(engine: 'cartesia' | 'browser' | undefined) {
  if (engine) cartesia = engine === 'cartesia' ? 'on' : 'off';
}

function clip(text: string): Promise<string | null> {
  let pending = clips.get(text);
  if (!pending) {
    pending = fetch(`${API_BASE}/tts`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
      .then(async (response) => {
        if (response.status === 503) cartesia = 'off'; // el servidor no tiene clave configurada
        if (!response.ok || !response.headers.get('content-type')?.includes('audio')) return null;
        return URL.createObjectURL(await response.blob());
      })
      .catch(() => null);
    clips.set(text, pending);
    void pending.then((url) => url === null && clips.delete(text)); // reintentar más tarde
  }
  return pending;
}

/** Genera de antemano las frases de la sesión (de 4 en 4 para no saturar el servidor). */
export async function preloadVoice(texts: string[]) {
  if (cartesia === 'off') return;
  const queue = [...texts];
  const worker = async () => {
    for (let text = queue.shift(); text !== undefined && cartesia !== 'off'; text = queue.shift())
      await clip(text);
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

function play(url: string, mine: number): Promise<void> {
  return new Promise((resolve) => {
    if (mine !== request) return resolve();
    const element = audio();
    element.onended = element.onerror = () => resolve();
    element.src = url;
    element.play().catch(() => resolve());
  });
}

// ---------------------------------------------------------------- API pública
/** Llamar desde el clic de Empezar: desbloquea el audio (iOS/Android) y la voz del navegador. */
export function unlockVoice() {
  const element = audio();
  element.src = SILENCE;
  element.play().catch(() => undefined);
  const s = synth();
  if (s) {
    s.resume();
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    s.speak(silent);
  }
}

/** Dice una frase (o sus partes, una tras otra). Interrumpe lo anterior para no atrasarse. */
export async function speak(text: string | string[]) {
  const parts = (Array.isArray(text) ? text : [text]).filter((part) => part.trim());
  if (!parts.length) return;
  const mine = ++request;
  stopVoice(false);
  if (cartesia !== 'off') {
    const urls = await Promise.all(parts.map(clip));
    if (mine !== request) return; // llegó otra frase mientras se generaba
    if (urls.every(Boolean)) {
      for (const url of urls) await play(url!, mine);
      return;
    }
  }
  if (mine === request) speakBrowser(parts.join(' '));
}

export function stopVoice(invalidate = true) {
  if (invalidate) request += 1;
  if (player && !player.paused) player.pause();
  synth()?.cancel();
}
