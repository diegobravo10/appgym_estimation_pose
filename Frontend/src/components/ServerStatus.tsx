import { SERVER_LABEL, type ServerState } from '../features/analysis/useHealth';

export default function ServerStatus({ state }: { state: ServerState }) {
  const { text, tone } = SERVER_LABEL[state];
  return <span className={`pill ${tone}`}>{text}</span>;
}
