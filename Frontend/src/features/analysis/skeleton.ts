/** Dibuja el esqueleto que devuelve el servidor (33 puntos normalizados de MediaPipe Pose). */
const NAMES = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index',
];
const I = Object.fromEntries(NAMES.map((name, index) => [name, index]));
// Mismas conexiones que gym3d.app.demo.CONNECTIONS, más pies.
const BONES = [
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
  ['left_ankle', 'left_foot_index'],
  ['right_ankle', 'right_foot_index'],
].map(([a, b]) => [I[a], I[b]]);
const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const VISIBLE = 0.6; // PoseConfig.min_visibility de gym3d

export type Landmarks = [number, number, number][];

export function drawSkeleton(canvas: HTMLCanvasElement, points: Landmarks | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  if (!points) return;
  const scale = Math.max(w, h) / 900;
  ctx.lineCap = 'round';
  for (const [a, b] of BONES) {
    const p = points[a];
    const q = points[b];
    if (!p || !q || Math.min(p[2], q[2]) < 0.3) continue;
    const ok = Math.min(p[2], q[2]) >= VISIBLE;
    ctx.strokeStyle = ok ? 'rgba(245, 197, 24, 0.95)' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = (ok ? 5 : 3) * scale;
    ctx.beginPath();
    ctx.moveTo(p[0] * w, p[1] * h);
    ctx.lineTo(q[0] * w, q[1] * h);
    ctx.stroke();
  }
  for (const index of JOINTS) {
    const p = points[index];
    if (!p || p[2] < 0.3) continue;
    const ok = p[2] >= VISIBLE;
    ctx.fillStyle = ok ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.strokeStyle = ok ? '#0b1320' : 'transparent';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(p[0] * w, p[1] * h, (ok ? 6 : 4) * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
