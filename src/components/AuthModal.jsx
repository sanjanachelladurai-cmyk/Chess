import { useEffect, useState } from 'react';
import { X, Crown, Check, ArrowRight } from 'lucide-react';

export default function AuthModal({ open, mode, onClose, onSwitchMode }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) {
      setDone(false);
      setError('');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isJoin = mode === 'join';

  const handleSubmit = (e) => {
    e.preventDefault();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!validEmail) {
      setError('Please enter a valid email address.');
      return;
    }
    if (isJoin && !name.trim()) {
      setError('Please tell us your player name.');
      return;
    }
    setError('');
    if (isJoin) {
      try {
        const existing = JSON.parse(localStorage.getItem('chessverse_waitlist') || '[]');
        existing.push({ name: name.trim(), email: email.trim(), at: new Date().toISOString() });
        localStorage.setItem('chessverse_waitlist', JSON.stringify(existing));
      } catch {
        /* storage unavailable — still confirm the request */
      }
    }
    setDone(true);
  };

  const inputCls =
    'w-full border border-white/15 bg-white/[0.04] px-4 py-3.5 text-sm text-bone placeholder:text-fog/70 outline-none transition-colors focus:border-gold';

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={isJoin ? 'Join ChessVerse' : 'Login'}>
      <button
        aria-label="Close"
        onClick={onClose}
        className="fade-in absolute inset-0 bg-ink/80 backdrop-blur-sm"
      />
      <div className="modal-in relative max-h-[92svh] w-full max-w-md overflow-y-auto border border-white/12 bg-coal px-7 py-9 shadow-2xl sm:px-9">
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center border border-white/15 text-bone/70 transition-colors hover:border-gold hover:text-gold"
        >
          <X className="h-4 w-4" />
        </button>

        <span className="flex h-11 w-11 items-center justify-center border border-gold/50 text-gold">
          <Crown className="h-5 w-5" strokeWidth={1.5} />
        </span>
        <p className="eyebrow mt-5 text-[9px] uppercase text-gold">ChessVerse</p>
        <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-bone">
          {isJoin ? 'Join ChessVerse' : 'Welcome back'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-fog">
          {isJoin
            ? 'Early access is open. Leave your details and we will email your invitation when your seat at the board is ready.'
            : 'Player accounts arrive with the public launch. Join the early-access list and we will email your invite.'}
        </p>

        {done ? (
          <div className="fade-in mt-8 border border-gold/40 bg-gold/10 px-5 py-6 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-gold text-gold">
              <Check className="h-5 w-5" />
            </span>
            <p className="mt-4 font-serif text-xl italic text-bone">
              {isJoin ? `You are on the list${name.trim() ? `, ${name.trim().split(' ')[0]}` : ''}.` : 'Request received.'}
            </p>
            <p className="mt-1 text-sm text-fog">
              {isJoin
                ? 'Watch your inbox — your move is coming.'
                : 'Join the waitlist below and we will be in touch.'}
            </p>
            {!isJoin && (
              <button
                onClick={() => onSwitchMode('join')}
                className="mt-5 bg-bone px-6 py-3 text-[11px] font-bold uppercase tracking-[0.28em] text-ink transition-colors hover:bg-gold"
              >
                Join the waitlist
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-7 grid grid-cols-2 border border-white/12 text-center">
              {[
                { key: 'login', label: 'Login' },
                { key: 'join', label: 'Join' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => onSwitchMode(tab.key)}
                  className={`py-3 text-[11px] font-bold uppercase tracking-[0.28em] transition-colors ${
                    mode === tab.key ? 'bg-bone text-ink' : 'text-fog hover:text-bone'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {isJoin && (
                <div>
                  <label htmlFor="cv-name" className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-fog">
                    Player name
                  </label>
                  <input
                    id="cv-name"
                    className={inputCls}
                    placeholder="e.g. Magnus"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              )}
              <div>
                <label htmlFor="cv-email" className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-fog">
                  Email address
                </label>
                <input
                  id="cv-email"
                  type="email"
                  className={inputCls}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              {error && <p className="text-sm text-red-300">{error}</p>}
              <button
                type="submit"
                className="group flex w-full items-center justify-center gap-2 bg-bone py-4 text-[11px] font-bold uppercase tracking-[0.3em] text-ink transition-colors hover:bg-gold"
              >
                {isJoin ? 'Request invitation' : 'Continue'}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </form>
            <p className="mt-5 text-center text-xs leading-relaxed text-fog/80">
              No spam, ever. One email when your invitation is ready.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
