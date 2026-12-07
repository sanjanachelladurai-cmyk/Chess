import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatRemaining, sessionRemaining } from '../../services/sessionService.js';

export default function SessionCountdown({ session, onExpire, compact = false }) {
  const [remaining, setRemaining] = useState(() => sessionRemaining(session));
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
    setRemaining(sessionRemaining(session));
    const id = setInterval(() => {
      const next = sessionRemaining(session);
      setRemaining(next);
      if (next <= 0 && !firedRef.current) {
        firedRef.current = true;
        onExpire?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session, onExpire]);

  const urgent = remaining < 10 * 60 * 1000;

  return (
    <span
      className={`inline-flex items-center gap-2 ${compact ? 'text-[10px]' : 'text-xs'} font-semibold uppercase tracking-[0.18em] ${
        urgent ? 'text-red-300' : 'text-fog'
      }`}
      title="Temporary session time remaining"
    >
      <Clock className={`${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} ${urgent ? 'text-red-300' : 'text-gold'}`} />
      {session.role === 'guest' ? 'Session' : 'Signed in'} · {formatRemaining(remaining)}
    </span>
  );
}
