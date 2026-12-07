import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Eye,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Radio,
  RefreshCw,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import OnlineGame from './OnlineGame.jsx';
import { useSession } from '../../context/SessionContext.jsx';
import {
  connectMultiplayer,
  createRoom,
  ensureConnected,
  getSocket,
  isMultiplayerConfigured,
  joinRoom,
  requestLobby,
  requestRoomState,
  spectateRoom,
} from '../../services/multiplayerService.js';

const TIME_CONTROLS = [
  { value: '3+0', label: 'Blitz · 3+0' },
  { value: '5+3', label: 'Blitz · 5+3' },
  { value: '10+0', label: 'Rapid · 10+0' },
  { value: '15+10', label: 'Classical · 15+10' },
];

function RoomRow({ room, onJoin, onWatch, busy }) {
  const full = room.players >= room.capacity || room.status === 'finished';
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 px-5 py-4 last:border-b-0 hover:bg-white/[0.03]">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-bone">{room.name}</p>
          <span className="border border-white/15 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.15em] text-fog">
            {room.status === 'waiting' ? 'Open' : room.status === 'active' ? 'Live' : 'Finished'}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[9px] font-bold uppercase tracking-[0.18em] text-fog">
          <span>{room.timeControl}</span>
          <span>{room.players}/{room.capacity} players</span>
          <span className="flex items-center gap-1">
            <Eye className="h-3 w-3" /> {room.spectators}
          </span>
        </p>
      </div>
      <button
        onClick={full ? onWatch : onJoin}
        disabled={busy}
        className={`flex items-center gap-1.5 px-3.5 py-2 text-[9px] font-bold uppercase tracking-[0.18em] transition-colors disabled:opacity-50 ${
          full
            ? 'border border-white/20 text-bone/70 hover:border-gold hover:text-gold'
            : 'border border-gold/50 text-gold hover:bg-gold hover:text-ink'
        }`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : full ? (
          <Eye className="h-3.5 w-3.5" />
        ) : (
          <ArrowRight className="h-3.5 w-3.5" />
        )}
        {full ? 'Watch' : 'Take seat'}
      </button>
    </li>
  );
}

export default function MultiplayerLobby({ onPlayAi, onHistoryChanged }) {
  const { session, refresh } = useSession();
  const historyCallbackRef = useRef(onHistoryChanged);
  useEffect(() => {
    historyCallbackRef.current = onHistoryChanged;
  }, [onHistoryChanged]);
  const [snapshot, setSnapshot] = useState({
    connected: false,
    rooms: [],
    online: 0,
    checkedAt: null,
  });
  const [connection, setConnection] = useState('connecting');
  const [loading, setLoading] = useState(true);
  const [roomState, setRoomState] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [code, setCode] = useState('');
  const [form, setForm] = useState({
    name: '',
    visibility: 'public',
    timeControl: '5+3',
  });
  const [creating, setCreating] = useState(false);

  const showError = useCallback((error) => {
    setNotice({
      tone: 'error',
      text: error?.message || 'The multiplayer server could not complete that action.',
    });
  }, []);

  useEffect(() => {
    const socket = connectMultiplayer();

    const onConnect = () => {
      setConnection('connected');
      setLoading(false);
      setNotice((current) => (current?.tone === 'offline' ? null : current));
      requestLobby();
      requestRoomState();
    };
    const onDisconnect = (reason) => {
      setConnection(reason === 'io client disconnect' ? 'offline' : 'reconnecting');
      setNotice({
        tone: 'offline',
        text:
          reason === 'io client disconnect'
            ? 'You left the multiplayer connection.'
            : 'Connection lost. Trying to reconnect — your seat is held for a short grace period.',
      });
    };
    const onConnectError = (error) => {
      setConnection(error?.message === 'AUTH_REQUIRED' ? 'expired' : 'error');
      setLoading(false);
      setNotice({
        tone: 'error',
        text:
          error?.message === 'AUTH_REQUIRED'
            ? 'Your session has expired. Sign in again to play online.'
            : 'Could not reach the multiplayer server. Make sure the backend is running on port 3001.',
      });
    };
    const onSnapshot = (next) => {
      setSnapshot({
        connected: true,
        rooms: Array.isArray(next?.rooms) ? next.rooms : [],
        online: Number(next?.online) || 0,
        checkedAt: next?.checkedAt || Date.now(),
      });
      setConnection('connected');
      setLoading(false);
    };
    const onRoomState = (next) => {
      if (!next) return;
      setRoomState(next);
      setNotice(null);
    };
    const onClock = (next) => {
      setRoomState((current) =>
        current && current.roomId === next.roomId && current.gameId === next.gameId
          ? {
              ...current,
              clocks: next.clocks,
              turn: next.turn,
              status: next.status,
              clockUpdatedAt: next.serverNow,
              serverNow: next.serverNow,
            }
          : current,
      );
    };
    const onChat = (message) => {
      setRoomState((current) => {
        if (!current || current.roomId !== message.roomId) {
          return current && current.chat.some((item) => item.id === message.id)
            ? current
            : current;
        }
        if (current.chat.some((item) => item.id === message.id)) return current;
        return { ...current, chat: [...current.chat, message].slice(-120) };
      });
    };
    const onClosed = ({ reason } = {}) => {
      setRoomState(null);
      setNotice({ tone: 'info', text: reason || 'The room closed.' });
      requestLobby();
    };
    const onLeft = () => {
      setRoomState(null);
      requestLobby();
    };
    const onMatchResult = () => {
      historyCallbackRef.current?.();
    };
    const onAuthExpired = async () => {
      setConnection('expired');
      setNotice({
        tone: 'error',
        text: 'Your session expired. Refresh the page to sign in again.',
      });
      await refresh();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('lobby:snapshot', onSnapshot);
    socket.on('room:state', onRoomState);
    socket.on('match:clock', onClock);
    socket.on('match:chat', onChat);
    socket.on('room:closed', onClosed);
    socket.on('room:left', onLeft);
    socket.on('match:result', onMatchResult);
    socket.on('auth:expired', onAuthExpired);

    if (socket.connected) onConnect();
    else if (socket.active) setConnection('reconnecting');

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('lobby:snapshot', onSnapshot);
      socket.off('room:state', onRoomState);
      socket.off('match:clock', onClock);
      socket.off('match:chat', onChat);
      socket.off('room:closed', onClosed);
      socket.off('room:left', onLeft);
      socket.off('match:result', onMatchResult);
      socket.off('auth:expired', onAuthExpired);
    };
  }, [refresh]);

  const connected = connection === 'connected' && snapshot.connected;
  const configured = isMultiplayerConfigured();

  const createTable = async (event) => {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    setNotice(null);
    try {
      await ensureConnected();
      const response = await createRoom({
        name: form.name.trim(),
        visibility: form.visibility,
        timeControl: form.timeControl,
      });
      if (response.state) setRoomState(response.state);
    } catch (error) {
      showError(error);
    } finally {
      setCreating(false);
    }
  };

  const submitCode = async (event) => {
    event.preventDefault();
    const normalised = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(normalised)) {
      setNotice({
        tone: 'error',
        text: 'Invitation codes are 4–8 letters or numbers.',
      });
      return;
    }
    setBusyAction('code');
    setNotice(null);
    try {
      await ensureConnected();
      const response = await joinRoom({ code: normalised });
      if (response.state) setRoomState(response.state);
      setCode('');
    } catch (error) {
      showError(error);
    } finally {
      setBusyAction('');
    }
  };

  const takeSeat = async (room) => {
    setBusyAction(room.id);
    setNotice(null);
    try {
      await ensureConnected();
      const response =
        room.players >= room.capacity
          ? await spectateRoom({ roomId: room.id })
          : await joinRoom({ roomId: room.id });
      if (response.state) setRoomState(response.state);
    } catch (error) {
      showError(error);
    } finally {
      setBusyAction('');
    }
  };

  const watchRoom = async (room) => {
    setBusyAction(room.id);
    setNotice(null);
    try {
      await ensureConnected();
      const response = await spectateRoom({ roomId: room.id });
      if (response.state) setRoomState(response.state);
    } catch (error) {
      showError(error);
    } finally {
      setBusyAction('');
    }
  };

  const refreshLobby = () => {
    setLoading(true);
    requestLobby();
    setConnection((current) => (current === 'connected' ? current : 'connecting'));
    if (!getSocket().connected) connectMultiplayer();
  };

  const copySnapshotTime = useMemo(
    () =>
      snapshot.checkedAt
        ? new Date(snapshot.checkedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : null,
    [snapshot.checkedAt],
  );

  if (roomState) {
    return (
      <OnlineGame
        state={roomState}
        session={session}
        onState={setRoomState}
        onLeave={() => {
          setRoomState(null);
          requestLobby();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border px-5 py-4 ${
          connected ? 'border-gold/40 bg-gold/10' : 'border-white/10 bg-coal'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`relative flex h-9 w-9 items-center justify-center border ${
              connected ? 'border-gold/60 text-gold' : 'border-white/20 text-fog'
            }`}
          >
            {connected ? <Radio className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            {connected && <span className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-gold" />}
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-fog">
              Multiplayer server
            </p>
            <p className="text-sm font-semibold text-bone">
              {connected
                ? `Connected — ${snapshot.online} player${snapshot.online === 1 ? '' : 's'} online`
                : connection === 'expired'
                  ? 'Session expired'
                  : connection === 'reconnecting'
                    ? 'Reconnecting…'
                    : connection === 'error'
                      ? 'Server unreachable'
                      : 'Connecting…'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {copySnapshotTime && (
            <span className="hidden text-[9px] font-bold uppercase tracking-[0.18em] text-fog/60 sm:block">
              Updated {copySnapshotTime}
            </span>
          )}
          <button
            onClick={refreshLobby}
            disabled={loading}
            className="flex items-center gap-2 border border-white/20 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.24em] text-bone transition-colors hover:border-gold hover:text-gold disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-start justify-between gap-3 border px-4 py-3 text-xs leading-relaxed ${
            notice.tone === 'error'
              ? 'border-red-300/40 bg-red-400/10 text-red-100'
              : notice.tone === 'offline'
                ? 'border-gold/30 bg-gold/[0.08] text-bone/75'
                : 'border-white/15 bg-white/[0.03] text-bone/70'
          }`}
        >
          <span>{notice.text}</span>
          <button
            onClick={() => setNotice(null)}
            className="shrink-0 text-current opacity-60 transition-opacity hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <form onSubmit={createTable} className="border border-white/10 bg-coal p-5">
          <div className="flex items-center gap-2 text-gold">
            <Globe className="h-4 w-4" />
            <p className="text-[10px] font-bold uppercase tracking-[0.28em]">Open a table</p>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-bone/55">
            Create a real room on the ChessVerse server. Public rooms appear in
            the lobby; private rooms are reachable by invitation code.
          </p>
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.22em] text-fog">
                Room name
              </span>
              <input
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                maxLength={40}
                placeholder="e.g. The Gold Gambit"
                className="w-full border border-white/15 bg-white/[0.04] px-3 py-2.5 text-sm text-bone outline-none placeholder:text-fog/40 focus:border-gold"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.22em] text-fog">
                  Time control
                </span>
                <select
                  value={form.timeControl}
                  onChange={(event) => setForm((current) => ({ ...current, timeControl: event.target.value }))}
                  className="w-full border border-white/15 bg-coal px-3 py-2.5 text-sm text-bone outline-none focus:border-gold"
                >
                  {TIME_CONTROLS.map((control) => (
                    <option key={control.value} value={control.value}>
                      {control.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.22em] text-fog">
                  Visibility
                </span>
                <select
                  value={form.visibility}
                  onChange={(event) => setForm((current) => ({ ...current, visibility: event.target.value }))}
                  className="w-full border border-white/15 bg-coal px-3 py-2.5 text-sm text-bone outline-none focus:border-gold"
                >
                  <option value="public">Public room</option>
                  <option value="private">Private — invite only</option>
                </select>
              </label>
            </div>
            <button
              type="submit"
              disabled={creating || !connected}
              className="flex w-full items-center justify-center gap-2 bg-gold py-3.5 text-[10px] font-bold uppercase tracking-[0.24em] text-ink transition-colors hover:bg-bone disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
              {creating ? 'Opening the table…' : 'Create room'}
            </button>
          </div>
        </form>

        <form onSubmit={submitCode} className="border border-white/10 bg-coal p-5">
          <div className="flex items-center gap-2 text-gold">
            <KeyRound className="h-4 w-4" />
            <p className="text-[10px] font-bold uppercase tracking-[0.28em]">Invitation code</p>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-bone/55">
            Received a code? Take a seat in that exact room — players and
            spectators both welcome.
          </p>
          <input
            value={code}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase().replace(/\s/g, ''));
              setNotice(null);
            }}
            maxLength={8}
            placeholder="e.g. 7KQ2M"
            aria-label="Private room invitation code"
            className="mt-4 w-full border border-white/15 bg-white/[0.04] px-4 py-3 text-center font-display text-lg font-bold uppercase tracking-[0.4em] text-bone outline-none transition-colors placeholder:text-fog/40 focus:border-gold"
          />
          <button
            type="submit"
            disabled={busyAction === 'code' || !connected}
            className="mt-3 flex w-full items-center justify-center gap-2 border border-bone/40 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-bone transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === 'code' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
            Join room
          </button>
          <div className="mt-4 flex items-start gap-2 border-t border-white/10 pt-3 text-[10px] leading-relaxed text-fog/70">
            <Lock className="mt-0.5 h-3 w-3 shrink-0 text-gold" />
            Private rooms are not listed publicly. Invitation codes are generated
            by the server when a room is created.
          </div>
          {!configured && (
            <p className="mt-3 text-[10px] text-red-200">
              Multiplayer is not configured for this deployment.
            </p>
          )}
        </form>
      </div>

      <div className="border border-white/10 bg-coal">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-fog">
              Live public rooms
            </p>
            <p className="mt-1 font-display text-lg font-bold uppercase tracking-wide text-bone">
              {connected ? `${snapshot.rooms.length} room${snapshot.rooms.length === 1 ? '' : 's'}` : 'Lobby offline'}
            </p>
          </div>
          <Globe className="h-5 w-5 text-gold" />
        </div>

        {!connected ? (
          <div className="px-5 py-10 text-center">
            <WifiOff className="mx-auto h-7 w-7 text-fog/60" />
            <p className="mt-4 font-serif text-lg italic text-bone/70">
              {connection === 'connecting' || connection === 'reconnecting'
                ? 'Connecting to the live hall…'
                : 'The hall is quiet until the multiplayer server connects.'}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-fog/80">
              {connection === 'expired'
                ? 'Sign in again to receive a fresh server session, then return to this room.'
                : 'Start the ChessVerse backend with npm run dev, then refresh this panel.'}
            </p>
            <button
              onClick={onPlayAi}
              className="mt-5 inline-flex items-center gap-2 bg-bone px-5 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-ink transition-colors hover:bg-gold"
            >
              <Bot className="h-4 w-4" />
              Play vs AI now
            </button>
          </div>
        ) : (
          <ul>
            {snapshot.rooms.length === 0 && (
              <li className="px-5 py-10 text-center">
                <p className="text-sm text-bone/55">
                  No public rooms open right now. Create one above and invite a friend.
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-fog/60">
                  Private rooms stay hidden by design
                </p>
              </li>
            )}
            {snapshot.rooms.map((room) => (
              <RoomRow
                key={room.id}
                room={room}
                busy={busyAction === room.id}
                onJoin={() => takeSeat(room)}
                onWatch={() => watchRoom(room)}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="border border-white/10 bg-coal p-5">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-fog">
            <Radio className="h-3.5 w-3.5 text-gold" /> How live play works
          </p>
          <ul className="mt-3 space-y-2 text-sm text-bone/65">
            {[
              'The server owns the position and clock.',
              'Moves are validated against the real rules.',
              'Spectators see the same board, live.',
              'Results are written to session history.',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-white/10 bg-coal p-5">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-fog">
            <Eye className="h-3.5 w-3.5 text-gold" /> Connection etiquette
          </p>
          <p className="mt-3 text-sm leading-relaxed text-bone/60">
            If a connection drops, the table holds your seat for a short grace
            period. Reconnect in the same tab or sign back in to resume. A player
            who does not return forfeits the game.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-fog/60">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            {snapshot.online} authenticated player{snapshot.online === 1 ? '' : 's'} online
          </p>
        </div>
      </div>

      {configured && (
        <p className="flex items-center gap-2 text-[10px] leading-relaxed text-fog/60">
          <ShieldCheckIcon />
          Rooms, moves, chat and clocks are handled by the ChessVerse server over
          an authenticated Socket.IO connection.
        </p>
      )}
    </div>
  );
}

function ShieldCheckIcon() {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-gold/30 text-gold">
      <Lock className="h-3 w-3" />
    </span>
  );
}
