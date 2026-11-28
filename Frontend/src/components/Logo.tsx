import { Dumbbell } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="logo" aria-label="APPGYM, inicio">
      <span className="logo-mark">
        <Dumbbell size={18} strokeWidth={2.4} />
      </span>
      <span>
        APP<b>GYM</b>
      </span>
    </Link>
  );
}
