import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Swords,
  Users,
  Puzzle,
  History as HistoryIcon,
  ShieldCheck,
  LogOut,
  Crown,
  Copy,
  Check,
  ArrowRight,
  ArrowUpRight,
  Globe,
  Bot,
  WifiOff,
  Sparkles,
  X,
  KeyRound,
  Clock,
  UserPlus,
  DoorOpen,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GuestAvatar from '../components/dashboard/GuestAvatar.jsx';
import SessionCountdown from '../components/dashboard/SessionCountdown.jsx';
import AiGame from '../components/dashboard/AiGame.jsx';
import PuzzleTrainer from '../components/dashboard/PuzzleTrainer.jsx';
import MultiplayerLobby from '../components/dashboard/MultiplayerLobby.jsx';
import HistoryList from '../components/dashboard/HistoryList.jsx';
import PermissionsCard from '../components/dashboard/PermissionsCard.jsx';
import { useSession } from '../context/SessionContext.jsx';
import { getHistory, recordMatch } from '../services/sessionService.js';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'play', label: 'Play AI', icon: Swords },
  { key: 'rooms', label: 'Online & Rooms', icon: Globe },
  { key: 'puzzles', label: 'Puzzles', icon: Puzzle },
  { key: 'history', label: 'History', icon: HistoryIcon },
  { key: 'permissions', label: 'Permissions', icon: ShieldCheck },
];

function GuestBadge({ member = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[8px] font-bold uppercase tracking-[0.26em] ${
        member
          ? 'border-bone/30 bg-white/5 text-bone/80'
          : 'border-gold/60 bg-gold/10 text-gold'
      }`}
    >
      {member ? <Check className="h-2.5 w-2.5" /> : <Crown className="h-2.5 w-2.5" />}
      {member ? 'Member' : 'Guest Player'}
    </span>
  );
}

function ActionCard({ icon: Icon, title, copy, meta, tone = 'default', onClick }) {
  return (
    <button
      onClick={onClick}
      className={`group relative overflow-hidden border p-5 text-left transition-all duration-500 hover:-translate-y-1 ${
        tone === 'gold'
          ? 'border-gold/50 bg-gradient-to-br from-gold/15 to-transparent hover:border-gold'
          : 'border-white/10 bg-coal hover:border-gold/50'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 items-center justify-center border border-gold/40 text-gold transition-colors duration-500 group-hover:bg-gold group-hover:text-ink">
          <Icon className="h-5 w-5" strokeWidth={1.6} />
        </span>
        <ArrowUpRight className="h-4 w-4 text-bone/30 transition-all duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gold" />
      </div>
      <h3 className="mt-4 font-display text-lg font-bold uppercase tracking-[0.1em] text-bone">
        {title}
      </h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-bone/55">{copy}</p>
      {meta && (
        <p className="mt-4 flex items-center gap-1.5 border-t border-white/10 pt-3 text-[9px] font-bold uppercase tracking-[0.22em] text-fog">
          {meta}
        </p>
      )}
    </button>
  );
}

function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <div className="border border-white/10 bg-coal p-5">
      <div className="flex items-center justify-between">
        <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-fog">{label}</p>
        <Icon className="h-4 w-4 text-gold" />
      </div>
      <p className="mt-3 font-display text-3xl font-bold text-bone">{value}</p>
      {hint && <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-fog/80">{hint}</p>}
    </div>
  );
}

export default function GuestDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { session, loading: sessionLoading, logout } = useSession();
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const tab = searchParams.get('tab') || 'overview';
  const upgraded = searchParams.get('upgraded') === '1';
  const isGuest = session?.role === 'guest';

  const refreshHistory = useCallback(async (current = session) => {
    if (!current) {
      setHistory([]);
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const entries = await getHistory(current);
      setHistory(entries);
    } catch (error) {
      setHistory([]);
      setHistoryError(error?.message || 'Could not load your match history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      setHistory([]);
      setHistoryLoading(false);
      return;
    }
    refreshHistory(session);
  }, [session?.sessionId, session?.role, refreshHistory]);

  useEffect(() => {
    if (tab === 'history' && session) refreshHistory(session);
    // The history tab always reflects the latest server results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const setTab = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const dismissUpgrade = () => {
    const params = new URLSearchParams(searchParams);
    params.delete('upgraded');
    setSearchParams(params, { replace: true });
  };

  useEffect(() => {
    document.body.style.overflow = confirmEnd ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [confirmEnd]);

  const handleExpire = useCallback(async () => {
    await logout();
    navigate('/login?expired=1', { replace: true });
  }, [logout, navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleMatchComplete = useCallback(
    async (entry) => {
      if (!session) return;
      try {
        await recordMatch(session, entry);
        await refreshHistory(session);
      } catch (error) {
        setHistoryError(error?.message || 'Could not save that result.');
      }
    },
    [session, refreshHistory],
  );

  const copyGuestId = async () => {
    if (!session?.guestId) return;
    try {
      await navigator.clipboard.writeText(session.guestId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard can be blocked; the ID stays visible for manual copy */
    }
  };

  const puzzlesSolved = useMemo(
    () =>
      new Set(
        history.filter((h) => h.type === 'puzzle' && h.result === 'solved').map((h) => h.title),
      ).size,
    [history],
  );

  if (sessionLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-ink" aria-busy="true">
        <Crown className="h-6 w-6 animate-pulse text-gold" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login?tab=guest" replace />;
  }

  const firstName = session.displayName.split(/[\s_-]+/)[0];
  const upgradeHref = '/login?tab=register&upgrade=1';

  return (
    <div className="min-h-svh bg-ink text-bone">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-12">
          <Logo href="/" />

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden sm:block">
              <SessionCountdown session={session} onExpire={handleExpire} compact />
            </div>
            <div className="hidden items-center gap-2.5 sm:flex">
              <GuestAvatar name={session.displayName} seed={session.avatarSeed} size="sm" isGuest={isGuest} />
              <div className="leading-tight">
                <p className="max-w-[140px] truncate text-sm font-semibold text-bone">
                  {session.displayName}
                </p>
                <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.22em] text-gold">
                  {isGuest ? 'Guest Player' : 'Member'}
                </p>
              </div>
            </div>
            {isGuest && (
              <button
                onClick={() => navigate(upgradeHref)}
                className="hidden items-center gap-2 bg-gold px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.22em] text-ink transition-colors hover:bg-bone md:flex"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create Your Account
              </button>
            )}
            <button
              onClick={() => setConfirmEnd(true)}
              className="flex h-10 w-10 items-center justify-center border border-white/15 text-bone/60 transition-colors hover:border-gold hover:text-gold"
              aria-label="End session"
              title="End session"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="grid gap-8 xl:grid-cols-[265px_minmax(0,1fr)] xl:gap-10">
          {/* Sidebar */}
          <aside className="min-w-0 space-y-5 xl:sticky xl:top-24 xl:self-start">
            <div className="border border-white/10 bg-coal p-5">
              <div className="flex items-center gap-4 xl:block">
                <GuestAvatar
                  name={session.displayName}
                  seed={session.avatarSeed}
                  size="lg"
                  isGuest={isGuest}
                />
                <div className="min-w-0 xl:mt-4">
                  <GuestBadge member={!isGuest} />
                  <p className="mt-2 truncate font-display text-xl font-bold tracking-wide text-bone">
                    {session.displayName}
                  </p>
                  {isGuest ? (
                    <button
                      onClick={copyGuestId}
                      className="mt-1 flex max-w-full items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-fog transition-colors hover:text-gold"
                      title="Copy guest ID"
                    >
                      <span className="truncate">{session.guestId}</span>
                      {copied ? <Check className="h-3 w-3 text-gold" /> : <Copy className="h-3 w-3" />}
                    </button>
                  ) : (
                    <p className="mt-1 truncate text-[11px] text-fog">{session.email}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                <SessionCountdown session={session} onExpire={handleExpire} />
                <p className="flex items-start gap-2 text-[10px] leading-relaxed text-fog/80">
                  {isGuest ? (
                    <>
                      <Clock className="mt-0.5 h-3 w-3 shrink-0 text-gold" />
                      Temporary session — data is erased at expiry.
                    </>
                  ) : (
                    <>
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-gold" />
                      Progress is saved to your account.
                    </>
                  )}
                </p>
              </div>

              {isGuest && (
                <button
                  onClick={() => navigate(upgradeHref)}
                  className="mt-4 flex w-full items-center justify-center gap-2 bg-gold px-4 py-3 text-[9px] font-bold uppercase tracking-[0.22em] text-ink transition-colors hover:bg-bone"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Your Account
                </button>
              )}
            </div>

            <nav
              aria-label="Dashboard"
              className="grid grid-cols-2 gap-1 border border-white/10 bg-coal p-1.5 xl:flex xl:flex-col xl:gap-0 xl:p-2"
            >
              {TABS.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => setTab(item.key)}
                    className={`flex w-full items-center gap-3 px-3.5 py-3 text-left text-[10px] font-bold uppercase tracking-[0.2em] transition-colors ${
                      active
                        ? 'bg-gold text-ink'
                        : 'text-bone/60 hover:bg-white/5 hover:text-bone'
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main */}
          <main className="min-w-0">
            {historyError && (
              <div className="mb-6 flex items-start gap-3 border border-red-300/40 bg-red-400/10 px-5 py-4">
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                <p className="text-xs leading-relaxed text-red-100/90">{historyError}</p>
              </div>
            )}

            {upgraded && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-gold/50 bg-gold/10 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-gold" />
                  <div>
                    <p className="text-sm font-semibold text-bone">
                      Welcome, member{session.displayName ? ` ${session.displayName}` : ''}.
                    </p>
                    <p className="text-xs text-bone/60">
                      Your guest progress{session.migratedMatches ? ` (${session.migratedMatches} records)` : ''} was carried over to your account.
                    </p>
                  </div>
                </div>
                <button
                  onClick={dismissUpgrade}
                  aria-label="Dismiss"
                  className="text-bone/50 transition-colors hover:text-bone"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div key={tab} className="fade-up">
              {tab === 'overview' && (
                <div className="space-y-8">
                  <div className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-gold">
                        {isGuest ? 'Guest dashboard' : 'Member dashboard'}
                      </p>
                      <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                        Good to see you, {firstName}.
                      </h1>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <GuestBadge member={!isGuest} />
                        <p className="text-sm text-bone/55">
                          {isGuest
                            ? 'The board is set. Your session is temporary — make every move count.'
                            : 'Your board, your progress, permanently kept.'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setTab('play')}
                      className="group flex items-center gap-2 bg-bone px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.24em] text-ink transition-colors hover:bg-gold"
                    >
                      Start playing
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </button>
                  </div>

                  {isGuest && (
                    <div className="relative overflow-hidden border border-gold/40 bg-gradient-to-r from-gold/15 via-gold/[0.05] to-transparent px-5 py-5 sm:px-6">
                      <div className="relative flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <span className="hidden h-11 w-11 shrink-0 items-center justify-center border border-gold/50 text-gold sm:flex">
                            <Crown className="h-5 w-5" strokeWidth={1.6} />
                          </span>
                          <div>
                            <p className="font-display text-lg font-bold uppercase tracking-wide text-bone">
                              Keep your progress
                            </p>
                            <p className="mt-1 max-w-lg text-sm leading-relaxed text-bone/60">
                              Create a free account to save this session’s matches
                              and puzzles before they expire.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => navigate(upgradeHref)}
                          className="flex items-center gap-2 border border-gold px-5 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-gold transition-colors hover:bg-gold hover:text-ink"
                        >
                          Create Your Account
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <StatCard
                      label={isGuest ? 'Matches this session' : 'Saved matches'}
                      value={history.filter((h) => h.type !== 'puzzle').length}
                      hint={isGuest ? 'Not saved permanently' : 'Stored on your account'}
                      icon={Swords}
                    />
                    <StatCard
                      label="Puzzles solved"
                      value={puzzlesSolved}
                      hint={`${Math.max(0, 3 - puzzlesSolved)} remaining in set`}
                      icon={Puzzle}
                    />
                    <div className="border border-white/10 bg-coal p-5">
                      <div className="flex items-center justify-between">
                        <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-fog">
                          {isGuest ? 'Temporary session' : 'Account session'}
                        </p>
                        <Clock className="h-4 w-4 text-gold" />
                      </div>
                      <p className="mt-3 font-display text-3xl font-bold text-bone">
                        {isGuest ? '2h' : '7d'}
                      </p>
                      <div className="mt-1">
                        <SessionCountdown session={session} onExpire={handleExpire} compact />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-end justify-between gap-4">
                      <h2 className="font-display text-xl font-bold uppercase tracking-[0.12em] text-bone">
                        Choose your table
                      </h2>
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-fog">
                        {isGuest ? 'All modes · Guest access' : 'All modes · Member access'}
                      </span>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      <ActionCard
                        icon={Globe}
                        title="Play Online"
                        copy="Find a live opponent and take your seat at the global board."
                        meta={
                          <>
                            <Globe className="h-3 w-3" /> Live server rooms
                          </>
                        }
                        onClick={() => setTab('rooms')}
                      />
                      <ActionCard
                        icon={Users}
                        title="Play With Friends"
                        copy="Open a private room and share an invitation code with a friend."
                        meta={
                          <>
                            <KeyRound className="h-3 w-3" /> Invitation rooms
                          </>
                        }
                        onClick={() => setTab('rooms')}
                      />
                      <ActionCard
                        icon={Bot}
                        title="Play Against AI"
                        copy="A thinking opponent, ready now. Test your openings move by move."
                        meta={
                          <>
                            <Sparkles className="h-3 w-3" /> Ready to play
                          </>
                        }
                        tone="gold"
                        onClick={() => setTab('play')}
                      />
                      <ActionCard
                        icon={Puzzle}
                        title="Chess Puzzles"
                        copy="Three mate-in-one studies. Find the finish in the fewest moves."
                        meta={
                          <>
                            <Check className="h-3 w-3" /> {puzzlesSolved} of 3 solved
                          </>
                        }
                        onClick={() => setTab('puzzles')}
                      />
                      <ActionCard
                        icon={DoorOpen}
                        title="Available Public Rooms"
                        copy="Browse open rooms from the community and join with one click."
                        meta={
                          <>
                            <Globe className="h-3 w-3" /> Open the live hall
                          </>
                        }
                        onClick={() => setTab('rooms')}
                      />
                    </div>
                  </div>

                  <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="font-display text-xl font-bold uppercase tracking-[0.12em] text-bone">
                          Recent activity
                        </h2>
                        <button
                          onClick={() => setTab('history')}
                          className="text-[9px] font-bold uppercase tracking-[0.22em] text-gold transition-colors hover:text-bone"
                        >
                          View all
                        </button>
                      </div>
                      <div className="border border-white/10 bg-coal">
                        {history.length === 0 ? (
                          <div className="px-5 py-8 text-center">
                            <HistoryIcon className="mx-auto h-6 w-6 text-fog/50" />
                            <p className="mt-3 text-sm text-bone/55">
                              No matches yet. Your first game starts here.
                            </p>
                            <button
                              onClick={() => setTab('play')}
                              className="mt-4 text-[10px] font-bold uppercase tracking-[0.22em] text-gold hover:text-bone"
                            >
                              Play the AI →
                            </button>
                          </div>
                        ) : (
                          <ul>
                            {history.slice(0, 4).map((entry) => (
                              <li
                                key={entry.id}
                                className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-3 last:border-b-0"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-bone">
                                    {entry.title}
                                  </p>
                                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-fog">
                                    {entry.type} · {entry.moves} moves
                                  </p>
                                </div>
                                <span className="border border-gold/40 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.18em] text-gold">
                                  {entry.result}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="border border-white/10 bg-coal p-5">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-gold" />
                        <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-fog">
                          {isGuest ? 'Guest permissions' : 'Member benefits'}
                        </p>
                      </div>
                      <ul className="mt-4 space-y-2.5 text-sm">
                        {(isGuest
                          ? [
                              'Play AI, online & private rooms',
                              'Chat during permitted matches',
                              'View history for this session',
                            ]
                          : [
                              'Play AI, online & private rooms',
                              'Chat during online matches',
                              'Permanent match history',
                              'Statistics & global rankings',
                            ]
                        ).map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-bone/75">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                            {item}
                          </li>
                        ))}
                      </ul>
                      {isGuest ? (
                        <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4 text-sm text-bone/40">
                          {['No permanent statistics', 'No global rankings', 'No profile after expiry'].map(
                            (item) => (
                              <p key={item} className="flex items-center gap-2.5">
                                <X className="h-3.5 w-3.5 shrink-0" />
                                {item}
                              </p>
                            ),
                          )}
                        </div>
                      ) : (
                        <p className="mt-4 border-t border-white/10 pt-4 text-sm text-bone/55">
                          All protected features are unlocked on this account.
                        </p>
                      )}
                      <button
                        onClick={() => setTab('permissions')}
                        className="mt-5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-gold hover:text-bone"
                      >
                        Full permissions
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'play' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-gold">Practice room</p>
                    <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                      Play against AI
                    </h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone/55">
                      A live chess engine is your opponent. Click a white piece,
                      then its destination. Completed games are added to your
                      {isGuest ? ' temporary session history.' : ' account history.'}
                    </p>
                  </div>
                  <AiGame session={session} onMatchComplete={handleMatchComplete} />
                </div>
              )}

              {tab === 'rooms' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-gold">Connect & compete</p>
                    <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                      Online & rooms
                    </h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone/55">
                      Live opponents, private invitation rooms, and match chat.
                      Connection status below is reported honestly by the lobby
                      service.
                    </p>
                  </div>
                  <MultiplayerLobby
                    onPlayAi={() => setTab('play')}
                    onHistoryChanged={() => refreshHistory(session)}
                  />
                </div>
              )}

              {tab === 'puzzles' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-gold">Train your eye</p>
                    <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                      Chess puzzles
                    </h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone/55">
                      Three verified mate-in-one positions. Every solve is
                      checked against the real rules — only checkmate counts.
                    </p>
                  </div>
                  <PuzzleTrainer onSolved={handleMatchComplete} />
                </div>
              )}

              {tab === 'history' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-gold">Your games</p>
                    <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                      {isGuest ? 'Session history' : 'Match history'}
                    </h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone/55">
                      {isGuest
                        ? 'Visible for the life of this guest session. Create an account to carry it forward.'
                        : 'Every result is stored against your member account.'}
                    </p>
                  </div>
                  {historyLoading ? (
                    <div className="border border-white/10 bg-coal px-6 py-14 text-center">
                      <Crown className="mx-auto h-5 w-5 animate-pulse text-gold" />
                      <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-fog">
                        Loading your history…
                      </p>
                    </div>
                  ) : (
                    <HistoryList
                      entries={history}
                      isGuest={isGuest}
                      onUpgrade={() => navigate(upgradeHref)}
                      onPlay={() => setTab('play')}
                    />
                  )}
                </div>
              )}

              {tab === 'permissions' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-gold">Access control</p>
                    <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                      Session permissions
                    </h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone/55">
                      Guest access is generous at the board, limited everywhere
                      that requires a permanent account.
                    </p>
                  </div>
                  <PermissionsCard session={session} />
                  {isGuest && (
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-gold/40 bg-gold/[0.08] px-5 py-5">
                      <div>
                        <p className="font-display text-lg font-bold uppercase tracking-wide text-bone">
                          Want all of it, permanently?
                        </p>
                        <p className="mt-1 text-sm text-bone/60">
                          Convert this session into a free account and keep your
                          matches and puzzles.
                        </p>
                      </div>
                      <button
                        onClick={() => navigate(upgradeHref)}
                        className="flex items-center gap-2 bg-gold px-5 py-3 text-[10px] font-bold uppercase tracking-[0.22em] text-ink transition-colors hover:bg-bone"
                      >
                        Create Your Account
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* End-session dialog */}
      {confirmEnd && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="End session"
        >
          <button
            aria-label="Cancel"
            onClick={() => setConfirmEnd(false)}
            className="fade-in absolute inset-0 bg-ink/80 backdrop-blur-sm"
          />
          <div className="modal-in relative w-full max-w-sm border border-white/12 bg-coal px-7 py-8">
            <p className="eyebrow text-[9px] uppercase text-gold">ChessVerse</p>
            <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-bone">
              Leave the board?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-bone/60">
              {isGuest
                ? 'Your temporary guest session and its history will be discarded immediately.'
                : 'You will be signed out of your account. Your saved games stay safe.'}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => setConfirmEnd(false)}
                className="border border-white/20 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-bone transition-colors hover:border-bone hover:bg-white/5"
              >
                Stay
              </button>
              <button
                onClick={handleLogout}
                className="bg-bone py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-ink transition-colors hover:bg-gold"
              >
                {isGuest ? 'End session' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
