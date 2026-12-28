import { AlertTriangle, CheckCircle2, HelpCircle, Info } from 'lucide-react';
import type { Repetition } from '../../services/api/types';

export function Verdict({ verdict }: { verdict: Repetition['verdict'] }) {
  if (verdict === 'uncertain')
    return (
      <span className="verdict uncertain" title="El sistema no estuvo seguro en esta repetición">
        <HelpCircle size={13} /> Sin veredicto
      </span>
    );
  return verdict === 'ok' ? (
    <span className="verdict ok">
      <CheckCircle2 size={13} /> Bien ejecutada
    </span>
  ) : (
    <span className="verdict review">
      <AlertTriangle size={13} /> Por corregir
    </span>
  );
}

/** Una repetición: veredicto, correcciones (reglas validadas o comparación con el entrenador). */
export default function RepCard({ rep }: { rep: Repetition }) {
  return (
    <article className="rep">
      <div className="rep-head">
        <b>
          Repetición {rep.number}{' '}
          <small>
            · {rep.start_s.toFixed(1)}–{rep.end_s.toFixed(1)} s
          </small>
        </b>
        <Verdict verdict={rep.verdict} />
      </div>
      {rep.messages.length > 0 && (
        <ul className={rep.verdict !== 'review' ? 'soft' : ''}>
          {rep.verdict !== 'review' && <li className="note">Detalle a cuidar:</li>}
          {rep.messages.map((m) => (
            <li key={m.rule_id}>
              {rep.verdict !== 'review' ? <Info size={14} /> : <AlertTriangle size={14} />}{' '}
              {m.message}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
