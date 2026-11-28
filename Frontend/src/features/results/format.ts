import { VIEW_LABELS, type CameraView } from '../catalog/types';
import type { EvaluationItem } from '../../services/api/types';

const dateFormat = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatDateTime = (iso: string) =>
  `${dateFormat.format(new Date(iso))} · ${timeFormat.format(new Date(iso))}`;

export function formatDuration(seconds: number) {
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

export function viewText(item: Pick<EvaluationItem, 'view' | 'detected_view'>) {
  if (item.view === 'auto')
    return item.detected_view ? `${VIEW_LABELS[item.detected_view]} (auto)` : 'Automática';
  return VIEW_LABELS[item.view as CameraView];
}

export function relativeDay(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  return formatDate(iso);
}
