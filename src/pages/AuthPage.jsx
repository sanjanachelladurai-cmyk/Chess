import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Mail,
  Lock,
  UserRound,
  Eye,
  EyeOff,
  Clock,
  ShieldCheck,
  Check,
  AlertTriangle,
  Loader2,
  Sparkles,
  Play,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GuestAvatar from '../components/dashboard/GuestAvatar.jsx';
import { useSession } from '../context/SessionContext.jsx';
import {
  createGuestSession,
  guestHistoryCount,
  login,
  registerAccount,
} from '../services/sessionService.js';

const TABS = [
  { key: 'login', label: 'Login' },
  { key: 'register', label: 'Create Account' },
  { key: 'guest', label: 'Play as Guest' },
];

const COPY = {
  login: {
    title: 'Welcome back.',
    text: 'Sign in and pick up exactly where you left the board.',
  },
  register: {
    title: 'Create your account.',
    text: 'A permanent seat at the board — saved games, ratings, and rooms.',
  },
  guest: {
    title: 'Step up to the board.',
    text: 'No email. No password. Choose a name and start playing in seconds.',
  },
};

export default function AuthPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { session: existing, loading: sessionLoading, error: sessionError } = useSession();

  const requestedTab = searchParams.get('tab');
  const tab = TABS.some((t) => t.key === requestedTab) ? requestedTab : 'login';
  const expired = searchParams.get('expired') === '1';
  const needsSession = searchParams.get('reason') === 'required';
  const upgrading = searchParams.get('upgrade') === '1';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [migrate, setMigrate] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const guestSession = existing?.role === 'guest' ? existing : null;
  const guestMatches = useMemo(
    () => (guestSession ? guestHistoryCount(guestSession) : 0),
    [guestSession],
  );
  const copy = COPY[tab];

  useEffect(() => {
    setError('');
  }, [tab]);

  useEffect(() => {
    if (guestSession && !name) setName(guestSession.displayName);
  }, [guestSession, name]);

  const switchTab = (next) => {
    const params = new URLSearchParams();
    params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (tab === 'guest') {
        await createGuestSession({ displayName: name });
        navigate('/dashboard', { replace: true });
      } else if (tab === 'login') {
        await login({ email, password });
        navigate('/dashboard', { replace: true });
      } else {
        await registerAccount({
          name,
          email,
          password,
          migrateGuest: Boolean(guestSession) && migrate,
        });
        navigate(
          guestSession && migrate ? '/dashboard?upgraded=1' : '/dashboard',
          { replace: true },
        );
      }
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  const inputWrap =
    'flex items-center gap-3 border border-white/15 bg-white/[0.04] px-4 transition-colors focus-within:border-gold';
  const inputCls =
    'w-full bg-transparent py-3.5 text-sm text-bone placeholder:text-fog/50 outline-none';

  return (
    <div className="min-h-svh bg-ink text-bone lg:grid lg:grid-cols-[0.85fr_1.15fr]">
      {/* Cinematic side panel */}
      <aside className="relative hidden min-h-svh overflow-hidden border-r border-white/10 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14">
        <img
          src="https://images.unsplash.com/photo-1529699211952-734e80c4d42b?q=80&w=1500&auto=format&fit=crop"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/90 via-ink/45 to-ink/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/80 via-transparent to-ink/50" />

        <div className="relative">
          <Logo href="/" />
        </div>

        <div className="relative max-w-md">
          <div className="flex items-center gap-4">
            <span className="h-px w-10 bg-gold" />
            <p className="eyebrow text-[9px] font-bold uppercase text-gold">
              Beyond the first move
            </p>
          </div>
          <h1 className="mt-6 font-display text-5xl font-black uppercase leading-[0.95] tracking-wide xl:text-6xl">
            The board
            <br />
            is yours.
          </h1>
          <p className="mt-5 font-serif text-xl italic leading-relaxed text-bone/70">
            Every game is a conversation in silence. Sit down, and let your
            moves do the talking.
          </p>

          <ul className="mt-8 space-y-3 border-t border-white/15 pt-6">
            {[
              'Live matches, private rooms and chat',
              'A thinking AI opponent, ready at any hour',
              'Puzzles, tournaments and a global leaderboard',
            ].map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-bone/65">
                <Check className="h-4 w-4 shrink-0 text-gold" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.3em] text-bone/40">
          <span>© 2026 ChessVerse</span>
          <span className="text-gold/80">Art of Strategy</span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-svh flex-col">
        <div className="flex items-center justify-between px-5 py-4 sm:px-8 lg:hidden">
          <Logo href="/" />
          <Link
            to="/"
            className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-fog transition-colors hover:text-bone"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:py-14">
          <div className="w-full max-w-[470px]">
            <div className="mb-8 hidden items-center justify-between lg:flex">
              <Link
                to="/"
                className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-fog transition-colors hover:text-bone"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to site
              </Link>
              <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.24em] text-bone/30">
                <ShieldCheck className="h-3 w-3 text-gold/70" />
                Secure server session
              </span>
            </div>

            {sessionError && !sessionLoading && (
              <div className="mb-5 flex items-start gap-3 border border-red-300/40 bg-red-400/10 px-4 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                <p className="text-xs leading-relaxed text-red-100/90">
                  {sessionError.message}
                </p>
              </div>
            )}

            {existing && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-gold/[0.08] px-4 py-3">
                <div className="flex items-center gap-3">
                  <GuestAvatar
                    name={existing.displayName}
                    seed={existing.avatarSeed}
                    size="sm"
                    isGuest={existing.role === 'guest'}
                  />
                  <div>
                    <p className="text-xs font-semibold text-bone">
                      Active session: {existing.displayName}
                    </p>
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold">
                      {existing.role === 'guest' ? 'Guest Player' : 'Member'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-gold hover:text-bone"
                >
                  Resume
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {expired && (
              <div className="mb-5 flex items-start gap-3 border border-white/15 bg-white/[0.03] px-4 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <p className="text-xs leading-relaxed text-bone/70">
                  Your guest session expired and its temporary data was erased.
                  Start a fresh session below — or create an account to keep
                  future progress.
                </p>
              </div>
            )}
            {needsSession && !expired && (
              <div className="mb-5 flex items-start gap-3 border border-white/15 bg-white/[0.03] px-4 py-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <p className="text-xs leading-relaxed text-bone/70">
                  Sign in or continue as a guest to enter the dashboard.
                </p>
              </div>
            )}

            <p className="eyebrow text-[9px] font-bold uppercase text-gold">
              {tab === 'guest' ? 'Guest access' : 'ChessVerse account'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-bone sm:text-4xl">
              {copy.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-bone/55">{copy.text}</p>

            {/* Tabs */}
            <div className="mt-7 grid grid-cols-3 border border-white/12 text-center">
              {TABS.map((item) => (
                <button
                  key={item.key}
                  onClick={() => switchTab(item.key)}
                  aria-pressed={tab === item.key}
                  className={`px-1 py-3 text-[9px] font-bold uppercase tracking-[0.14em] transition-colors sm:text-[10px] sm:tracking-[0.18em] ${
                    tab === item.key
                      ? item.key === 'guest'
                        ? 'bg-gold text-ink'
                        : 'bg-bone text-ink'
                      : 'text-fog hover:text-bone'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {tab === 'guest' && (
                <>
                  <div>
                    <label
                      htmlFor="guest-name"
                      className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-fog"
                    >
                      Display name <span className="text-fog/50">(optional)</span>
                    </label>
                    <div className={inputWrap}>
                      <UserRound className="h-4 w-4 shrink-0 text-fog" />
                      <input
                        id="guest-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={24}
                        className={inputCls}
                        placeholder="e.g. MidnightKnight"
                        autoComplete="nickname"
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-fog/70">
                      Leave blank and we will seat you as{' '}
                      <span className="text-bone/80">Guest_####</span>.
                    </p>
                  </div>

                  <div className="grid gap-2 border border-white/10 bg-white/[0.02] px-4 py-3.5 text-[11px] text-bone/60">
                    <p className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-gold" />
                      Temporary 2-hour session, no email required.
                    </p>
                    <p className="flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-gold" />
                      Play AI, online rooms, puzzles and chat. Upgrade any time.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="group flex w-full items-center justify-center gap-2 bg-gold py-4 text-[11px] font-bold uppercase tracking-[0.3em] text-ink transition-colors hover:bg-bone disabled:cursor-wait disabled:opacity-70"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Preparing your board…
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        Play as Guest
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>

                  <p className="text-center text-[11px] text-fog/70">
                    Guest progress is temporary. Create an account later to keep it.
                  </p>
                </>
              )}

              {tab !== 'guest' && (
                <>
                  {tab === 'register' && (
                    <div>
                      <label
                        htmlFor="account-name"
                        className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-fog"
                      >
                        Player name
                      </label>
                      <div className={inputWrap}>
                        <UserRound className="h-4 w-4 shrink-0 text-fog" />
                        <input
                          id="account-name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          maxLength={24}
                          className={inputCls}
                          placeholder="e.g. Magnus"
                          autoComplete="name"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="account-email"
                      className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-fog"
                    >
                      Email address
                    </label>
                    <div className={inputWrap}>
                      <Mail className="h-4 w-4 shrink-0 text-fog" />
                      <input
                        id="account-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputCls}
                        placeholder="you@example.com"
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="account-password"
                      className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-fog"
                    >
                      Password
                    </label>
                    <div className={inputWrap}>
                      <Lock className="h-4 w-4 shrink-0 text-fog" />
                      <input
                        id="account-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={inputCls}
                        placeholder={tab === 'register' ? 'At least 8 characters' : 'Your password'}
                        autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="text-fog transition-colors hover:text-bone"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {tab === 'register' && (
                      <p className="mt-2 text-[11px] text-fog/70">
                        Use 8 or more characters. Stored securely on the server.
                      </p>
                    )}
                  </div>

                  {tab === 'register' && guestSession && (
                    <div className="border border-gold/35 bg-gold/[0.07] px-4 py-3.5">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={migrate}
                          onChange={(e) => setMigrate(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#c8a96a]"
                        />
                        <span>
                          <span className="block text-xs font-semibold text-bone">
                            Bring my guest progress with me
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-bone/60">
                            {guestMatches > 0
                              ? `${guestMatches} match${guestMatches === 1 ? '' : 'es'} and puzzle solves from “${guestSession.displayName}” will be transferred.`
                              : `Keep the guest name “${guestSession.displayName}” and your session history.`}
                          </span>
                        </span>
                      </label>
                    </div>
                  )}

                  {upgrading && guestSession && tab === 'register' && (
                    <p className="flex items-center gap-2 text-[11px] text-gold">
                      <Sparkles className="h-3.5 w-3.5" />
                      You are upgrading your guest session — progress is preserved.
                    </p>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 border border-red-300/40 bg-red-400/10 px-4 py-3 text-xs leading-relaxed text-red-100"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="group flex w-full items-center justify-center gap-2 bg-bone py-4 text-[11px] font-bold uppercase tracking-[0.3em] text-ink transition-colors hover:bg-gold disabled:cursor-wait disabled:opacity-70"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {tab === 'login' ? 'Signing in…' : 'Creating account…'}
                      </>
                    ) : (
                      <>
                        {tab === 'login' ? 'Sign In' : 'Create Account'}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </>
              )}

              {tab === 'guest' && error && (
                <p role="alert" className="text-xs text-red-300">
                  {error}
                </p>
              )}
            </form>

            {tab !== 'guest' && (
              <button
                onClick={() => switchTab('guest')}
                className="group mt-6 flex w-full items-center justify-between gap-4 border border-gold/45 bg-gold/[0.07] px-4 py-4 text-left transition-colors hover:border-gold hover:bg-gold/[0.12]"
              >
                <span className="flex items-center gap-3">
                  <Crown className="h-5 w-5 text-gold" />
                  <span>
                    <span className="block text-xs font-bold uppercase tracking-[0.18em] text-bone">
                      No account? Play as Guest
                    </span>
                    <span className="mt-0.5 block text-[11px] text-bone/50">
                      Start in seconds — no email, no password.
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-gold transition-transform group-hover:translate-x-1" />
              </button>
            )}

            <p className="mt-8 border-t border-white/10 pt-5 text-center text-[10px] leading-relaxed text-fog/55">
              Sessions are protected by an httpOnly cookie and validated on every
              request by the ChessVerse server.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
