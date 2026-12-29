import { useEffect, useRef } from 'react';
import { FUTURE_S, PAST_S, type WaveStore } from './wave';

/** Colores validados sobre el azul noche (separación ΔE > 30 también con daltonismo). */
const IDEAL = '#3987e5';
const USER = '#f5c518';
const SURFACE = '#0b1320';
const GRID = 'rgba(255, 255, 255, 0.12)';
const INK = '#94a0b2';

/** Onda ideal y movimiento de la persona, en tiempo real. Se dibuja en canvas sin pasar por React. */
export default function WaveChart({ store, label }: { store: WaveStore; label: string | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      const context = canvas?.getContext('2d');
      if (!canvas || !context) return;
      const ratio = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (
        canvas.width !== Math.round(width * ratio) ||
        canvas.height !== Math.round(height * ratio)
      ) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const wave = store.ideal;
      if (!wave) return;

      const now = store.now();
      const low = Math.min(...wave.low);
      const high = Math.max(...wave.high);
      const pad = 22; // deja sitio a las etiquetas «Arriba» y «Abajo»
      const x = (t: number) => ((t - now + PAST_S) / (PAST_S + FUTURE_S)) * width;
      const y = (value: number) => {
        const share = (Math.min(high, Math.max(low, value)) - low) / (high - low);
        return height - pad - share * (height - 2 * pad);
      };

      const steps = Math.max(60, Math.round(width / 4));
      const samples = Array.from({ length: steps + 1 }, (_, i) => {
        const t = now - PAST_S + ((PAST_S + FUTURE_S) * i) / steps;
        return { t, ...store.sample(t, now) };
      });
      const trace = (from: number, to: number) => {
        context.beginPath();
        let started = false;
        for (const s of samples) {
          if (s.t < from || s.t > to) continue;
          if (started) context.lineTo(x(s.t), y(s.ideal));
          else context.moveTo(x(s.t), y(s.ideal));
          started = true;
        }
        context.stroke();
      };

      // Franja de las repeticiones correctas
      context.fillStyle = 'rgba(57, 135, 229, 0.16)';
      context.beginPath();
      samples.forEach((s, i) =>
        i ? context.lineTo(x(s.t), y(s.high)) : context.moveTo(x(s.t), y(s.high)),
      );
      for (const s of [...samples].reverse()) context.lineTo(x(s.t), y(s.low));
      context.fill();

      // Ahora
      context.strokeStyle = GRID;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x(now), 0);
      context.lineTo(x(now), height);
      context.stroke();

      // Onda ideal: continua lo que ya pasó, punteado lo que viene
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.strokeStyle = IDEAL;
      context.lineWidth = 2.5;
      trace(-Infinity, now);
      context.setLineDash([2, 7]);
      trace(now, Infinity);
      context.setLineDash([]);

      // Movimiento de la persona
      context.strokeStyle = USER;
      context.lineWidth = 3.5;
      context.beginPath();
      let previous: { t: number; value: number } | null = null;
      for (const { t, value } of store.points) {
        if (value === null) {
          previous = null;
          continue;
        }
        if (previous && t - previous.t < 0.5) context.lineTo(x(t), y(value));
        else context.moveTo(x(t), y(value));
        previous = { t, value };
      }
      context.stroke();
      if (previous && now - previous.t < 1) {
        context.fillStyle = USER;
        context.strokeStyle = SURFACE;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x(previous.t), y(previous.value), 6.5, 0, 2 * Math.PI);
        context.fill();
        context.stroke();
      }

      context.fillStyle = INK;
      context.font = '600 11px Manrope, system-ui, sans-serif';
      context.textBaseline = 'top';
      context.fillText('Arriba', 10, 4);
      context.textBaseline = 'bottom';
      context.fillText('Abajo', 10, height - 4);
      context.textAlign = 'left';
      context.fillText('Sigue la onda', x(now) + 8, height - 4);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [store]);

  return (
    <section className="wave" aria-label="Tu movimiento comparado con el ideal">
      <header>
        <b>{label ?? 'Tu movimiento'}</b>
        <span className="wave-key ideal">Ideal</span>
        <span className="wave-key band">Rango correcto</span>
        <span className="wave-key user">Tú</span>
      </header>
      <canvas ref={canvasRef} />
      {!label && <p>La gráfica aparece cuando se detecta la vista de la cámara.</p>}
    </section>
  );
}
