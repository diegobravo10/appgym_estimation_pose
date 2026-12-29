/**
 * Datos de la gráfica en vivo: la onda ideal (entrenadores) y la que dibuja la persona.
 * El servidor decide cuándo empieza cada onda (gym3d.references.wave); aquí solo se guardan y se consultan.
 */
import type { CameraView } from '../catalog/types';

export type IdealWave = {
  view: CameraView;
  label: string;
  starts_high: boolean;
  ideal: number[];
  low: number[];
  high: number[];
  duration_s: number;
};
export type WavePoint = {
  t: number;
  value: number | null;
  start: number | null;
  duration: number;
};
type Cycle = { start: number; duration: number };

export const PAST_S = 6;
export const FUTURE_S = 2.5;

const at = (curve: number[], phase: number) => {
  const x = Math.min(1, Math.max(0, phase)) * (curve.length - 1);
  const i = Math.min(curve.length - 2, Math.floor(x));
  return curve[i] + (curve[i + 1] - curve[i]) * (x - i);
};

export class WaveStore {
  ideal: IdealWave | null = null;
  points: { t: number; value: number | null }[] = [];
  private cycles: Cycle[] = [];
  private offset: number | null = null;

  setIdeal(wave: IdealWave) {
    this.ideal = wave;
  }

  push(point: WavePoint) {
    const offset = performance.now() / 1000 - point.t;
    this.offset = this.offset === null ? offset : 0.9 * this.offset + 0.1 * offset;
    this.points.push({ t: point.t, value: point.value });
    const last = this.cycles.at(-1);
    if (point.start !== null && point.start !== last?.start)
      this.cycles.push({ start: point.start, duration: point.duration });
    const oldest = point.t - PAST_S - 1;
    while (this.points.length && this.points[0].t < oldest) this.points.shift();
    while (this.cycles.length > 1 && this.cycles[1].start < oldest) this.cycles.shift();
  }

  /** Instante que se dibuja como «ahora»: avanza de forma continua aunque los datos lleguen a saltos. */
  now() {
    return this.offset === null ? 0 : performance.now() / 1000 - this.offset;
  }

  /** Fase (0-1) de la onda ideal en el instante t; 0 = esperando en la posición inicial. */
  phase(t: number, now: number) {
    let current: Cycle | null = null;
    for (const cycle of this.cycles) if (cycle.start <= t) current = cycle;
    if (current && t <= current.start + current.duration)
      return (t - current.start) / current.duration;
    if (t <= now) return 0;
    // Lo que viene: la siguiente repetición empieza al terminar la actual o, si la persona espera, ahora.
    const last = this.cycles.at(-1);
    const duration = last?.duration ?? this.ideal?.duration_s ?? 2;
    const from = Math.max(now, last ? last.start + last.duration : now);
    return ((t - from) % duration) / duration;
  }

  sample(t: number, now: number) {
    const wave = this.ideal!;
    const phase = this.phase(t, now);
    return {
      ideal: at(wave.ideal, phase),
      low: at(wave.low, phase),
      high: at(wave.high, phase),
    };
  }
}
