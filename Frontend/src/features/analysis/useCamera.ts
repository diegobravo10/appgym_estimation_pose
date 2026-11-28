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

/** Cámara del dispositivo en un <video>; se libera al desmontar o al ocultar la pestaña. */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0); // invalida un start() pendiente si se llamó a stop() mientras tanto
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState<CameraError | null>(null);
  const [active, setActive] = useState(false);

  const stop = useCallback(() => {
    generation.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }, []);

  const start = useCallback(
    async (mode: 'user' | 'environment' = facing) => {
      stop();
      const mine = generation.current;
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('unsupported');
        return false;
      }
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
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        setFacing(mode);
        setActive(true);
        return true;
      } catch (caught) {
        if (mine === generation.current) setError(classify(caught));
        return false;
      }
    },
    [facing, stop],
  );

  useEffect(() => {
    const onHidden = () => document.hidden && stop();
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      stop();
    };
  }, [stop]);

  return { videoRef, start, stop, active, error, facing };
}
