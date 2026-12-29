/**
 * Cliente del WebSocket /ws/live (ver Backend/app/routes/live.py).
 * Envía como máximo 15 imágenes JPEG por segundo, con hasta MAX_IN_FLIGHT en camino.
 * Por internet la ida y vuelta tarda 50-150 ms: con una sola imagen en vuelo el análisis
 * bajaría a 6-10 por segundo, y gym3d está calibrado a 15. Con 3 en vuelo se mantienen 15
 * y el retraso queda acotado: si el servidor va atrasado, se saltan imágenes en lugar de acumularlas.
 */
import type { Repetition, ViewChoice } from '../../services/api/types';
import type { CameraView } from '../catalog/types';
import type { Landmarks } from './skeleton';
import type { IdealWave, WavePoint } from './wave';

export type LiveState = {
  type: 'state';
  seq: number;
  skipped?: boolean;
  pose: boolean;
  landmarks: Landmarks | null;
  view: CameraView | null;
  auto_view: boolean;
  view_warning: string | null;
  setup: { active: boolean; status: string; progress: number; warnings: string[] } | null;
  notice: string | null;
  angle: { label: string; value: number } | null;
  wave: WavePoint | null;
  reps: number;
  timings: { pose_ms: number; depth_ms: number; classify_ms: number };
};

export type LiveEvent =
  | { type: 'status'; state: 'loading' }
  | { type: 'ready'; setup: boolean; phrases: string[] }
  | LiveState
  | ({ type: 'ideal' } & IdealWave)
  | ({ type: 'rep' } & Repetition)
  | { type: 'summary'; evaluation_id: string | null; repetitions: number }
  | { type: 'error'; message: string }
  | { type: 'closed' };

const FRAME_INTERVAL_MS = 70; // ≈ 14-15 FPS, el ritmo de análisis de gym3d
const MAX_SIDE = 720;
const JPEG_QUALITY = 0.75;
const MAX_IN_FLIGHT = 3;

export class LiveClient {
  private ws: WebSocket | null = null;
  private timer = 0;
  private inFlight = 0;
  private sentTimes: number[] = [];
  private lastSent = 0;
  private t0 = 0;
  private ready = false;
  private finished = false;
  private canvas = document.createElement('canvas');
  latency = 0;

  constructor(
    private video: HTMLVideoElement,
    private onEvent: (event: LiveEvent) => void,
  ) {}

  connect(exercise: string, view: ViewChoice) {
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${location.host}/ws/live`);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'start', exercise, view }));
    ws.onmessage = (message) => {
      const event = JSON.parse(message.data as string) as LiveEvent;
      if (event.type === 'ready') {
        this.ready = true;
        this.t0 = performance.now();
        this.timer = window.setInterval(() => this.tick(), 15);
      }
      if (event.type === 'state') {
        this.inFlight = Math.max(0, this.inFlight - 1);
        const sent = this.sentTimes.shift();
        if (sent !== undefined)
          this.latency = 0.8 * this.latency + 0.2 * (performance.now() - sent);
        if (event.skipped) return;
      }
      if (event.type === 'summary' || event.type === 'error') this.finished = true;
      this.onEvent(event);
    };
    ws.onclose = () => {
      this.halt();
      if (!this.finished) this.onEvent({ type: 'closed' });
    };
  }

  private tick() {
    const now = performance.now();
    const video = this.video;
    if (!this.ready || this.inFlight >= MAX_IN_FLIGHT || now - this.lastSent < FRAME_INTERVAL_MS)
      return;
    if (video.readyState < 2 || !video.videoWidth || this.ws?.readyState !== WebSocket.OPEN) return;
    this.inFlight += 1;
    this.lastSent = now;
    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    this.canvas.width = Math.round(video.videoWidth * scale);
    this.canvas.height = Math.round(video.videoHeight * scale);
    this.canvas.getContext('2d')?.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
    const stamp = now - this.t0;
    this.canvas.toBlob(
      async (blob) => {
        if (!blob || this.ws?.readyState !== WebSocket.OPEN) {
          this.inFlight -= 1;
          return;
        }
        const jpeg = new Uint8Array(await blob.arrayBuffer());
        const packet = new Uint8Array(8 + jpeg.length);
        new DataView(packet.buffer).setFloat64(0, stamp, true);
        packet.set(jpeg, 8);
        this.sentTimes.push(performance.now());
        this.ws.send(packet);
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  }

  remeasure() {
    this.ws?.send(JSON.stringify({ type: 'remeasure' }));
  }

  /** Pide el resumen; el servidor guarda la sesión y cierra la conexión. */
  finish() {
    this.ready = false;
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: 'stop' }));
    else this.onEvent({ type: 'closed' });
  }

  private halt() {
    this.ready = false;
    window.clearInterval(this.timer);
  }

  close() {
    this.finished = true;
    this.halt();
    this.ws?.close();
    this.ws = null;
  }
}
