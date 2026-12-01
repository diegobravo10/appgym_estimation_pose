import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraError = 'unsupported' | 'denied' | 'not-found' | 'busy' | 'unknown';

export const CAMERA_ERRORS: Record<CameraError, string> = {
  unsupported:
    'Este navegador no permite usar la cámara. Prueba con Chrome, Edge, Firefox o Safari actualizados.',
  denied:
    'No diste permiso para usar la cámara. Actívalo en la barra de direcciones y vuelve a intentarlo.',
  'not-found': 'No se encontró ninguna cámara conectada.',
  busy: 'La cámara está siendo usada por otra aplicación. Ciérrala y vuelve a intentarlo.',
  unknown: 'No se pudo iniciar la cámara.',
};

function classify(error: unknown): CameraError {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'not-found';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'unknown';
}

// Algunos celulares tardan en liberar la cámara: si se pide de nuevo enseguida entregan un video
// "mudo" (fotogramas negros) sin error. Se espera un poco tras soltarla y se verifica que lleguen imágenes.
const RELEASE_DELAY_MS = 350;
const FRAMES_TIMEOUT_MS = 3000;
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * Cámara del dispositivo en un <video>. Se apaga al ocultar la pestaña y se vuelve a encender
 * al regresar; se libera al desmontar. Si la cámara no entrega imágenes, se reintenta una vez.
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0); // invalida un start() pendiente si se llamó a stop() mientras tanto
  const releasedAt = useRef(0);
  const resumeOnVisible = useRef<'user' | 'environment' | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState<CameraError | null>(null);
  const [active, setActive] = useState(false);

  const stop = useCallback(() => {
    generation.current += 1;
    if (streamRef.current) releasedAt.current = performance.now();
    streamRef.current?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }, []);

  const open = useCallback(
    async (mode: 'user' | 'environment', retry: boolean): Promise<boolean> => {
      stop();
      const mine = generation.current;
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('unsupported');
        return false;
      }
      const wait = RELEASE_DELAY_MS - (performance.now() - releasedAt.current);
      if (wait > 0) await sleep(wait);
      if (mine !== generation.current) return false;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: mode,
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
        });
        if (mine !== generation.current) {
          stream.getTracks().forEach((track) => track.stop());
          return false;
        }
        streamRef.current = stream;
        const [track] = stream.getVideoTracks();
        // El sistema puede cortar la cámara (otra app, llamada): se intenta recuperarla una vez.
        if (track)
          track.onended = () => {
            if (mine === generation.current) void open(mode, false);
          };
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        setFacing(mode);
        setActive(true);
        if (retry && video) {
          // Si no llegan imágenes (video negro), se suelta la cámara y se pide otra vez.
          window.setTimeout(() => {
            if (mine !== generation.current) return;
            const live = track?.readyState === 'live' && !track.muted;
            if (!live || !video.videoWidth || video.paused) void open(mode, false);
          }, FRAMES_TIMEOUT_MS);
        }
        return true;
      } catch (caught) {
        if (mine === generation.current) setError(classify(caught));
        return false;
      }
    },
    [stop],
  );

  const start = useCallback(
    (mode: 'user' | 'environment' = facing) => open(mode, true),
    [facing, open],
  );

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        if (streamRef.current) resumeOnVisible.current = facing;
        stop();
      } else if (resumeOnVisible.current) {
        const mode = resumeOnVisible.current;
        resumeOnVisible.current = null;
        void open(mode, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [facing, open, stop]);

  // Liberar la cámara solo al desmontar (no cuando cambian las dependencias de arriba).
  useEffect(() => () => stop(), [stop]);

  return { videoRef, start, stop, active, error, facing };
}
