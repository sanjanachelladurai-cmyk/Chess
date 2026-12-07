import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Flag,
  Loader2,
  LogOut,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import ChessBoard from '../chess/ChessBoard.jsx';
import GuestAvatar from './GuestAvatar.jsx';
import {
  leaveRoom,
  offerDraw,
  requestRematch,
  resignGame,
  respondToDraw,
  sendChat,
  sendMove,
} from '../../services/multiplayerService.js';

function formatClock(ms) {
  const safe = Math.max(0, Number(ms) || 0);
  const total = Math.ceil(safe / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function PlayerCard({ player, color, active, clock, isYou, label }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 border px-3.5 py-3 transition-colors ${
        active ? 'border-gold/60 bg-gold/10' : 'border-white/10 bg-coal'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {player ? (
          <span className="relative">
            <GuestAvatar
              name={player.displayName}
              seed={player.avatarSeed}
              size="sm"
              isGuest={player.role === 'guest'}
            />
            <span
              className={`absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-ink ${
                player.connected ? 'bg-emerald-400' : 'bg-red-400'
              }`}
              title={player.connected ? 'Online' : 'Reconnecting'}
            />
          </span>
        ) : (
          <span className="flex h-10 w-10 items-center justify-center border border-white/15 text-fog/60">
            <Users className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-bone">
            {player?.displayName || 'Waiting for opponent'}
          </p>
          <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.2em] text-fog">
            {label} · {player ? (player.role === 'guest' ? 'Guest' : 'Member') : 'Empty seat'}
            {isYou ? ' · You' : ''}
          </p>
        </div>
      </div>
      <div className="text-right">
        <span
          className={`font-display text-xl font-bold tabular-nums ${
            active ? 'text-gold' : clock < 20_000 && clock > 0 ? 'text-red-300' : 'text-bone'
          }`}
        >
          {formatClock(clock)}
        </span>
        <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-fog">
          {color === 'w' ? 'White' : 'Black'}
        </p>
      </div>
    </div>
  );
}

export default function OnlineGame({ state, session, onLeave, onState }) {
  const [selected, setSelected] = useState(null);
  const [legal, setLegal] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [chatText, setChatText] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [clockTick, setClockTick] = useState(0);
  const chatEndRef = useRef(null);
  const clockBaseRef = useRef(Date.now());

  const myColor =
    state.players.w?.sessionId === session?.sessionId
      ? 'w'
      : state.players.b?.sessionId === session?.sessionId
        ? 'b'
        : null;
  const spectator = !myColor;
  const opponentColor = myColor === 'w' ? 'b' : 'w';
  const opponent = myColor ? state.players[opponentColor] : null;
  const game = useMemo(() => {
    try {
      return new Chess(state.fen);
    } catch {
      return new Chess();
    }
  }, [state.fen]);

  const checkSquare = useMemo(() => {
    if (!game.inCheck()) return null;
    const color = game.turn();
    for (const row of game.board()) {
      for (const square of row) {
        if (square && square.type === 'k' && square.color === color) return square.square;
      }
    }
    return null;
  }, [game]);

  const canMove =
    state.status === 'active' &&
    Boolean(myColor) &&
    state.turn === myColor &&
    !pending;

  useEffect(() => {
    setSelected(null);
    setLegal([]);
  }, [state.fen, state.status]);

  useEffect(() => {
    clockBaseRef.current = Date.now();
    setClockTick((value) => value + 1);
  }, [state.clocks.w, state.clocks.b, state.turn, state.status]);

  useEffect(() => {
    if (state.status !== 'active') return undefined;
    const timer = setInterval(() => setClockTick((value) => value + 1), 500);
    return () => clearInterval(timer);
  }, [state.status]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [state.chat.length]);

  useEffect(() => {
    if (!confirmResign) return undefined;
    const timer = setTimeout(() => setConfirmResign(false), 5000);
    return () => clearTimeout(timer);
  }, [confirmResign]);

  const displayClocks = useMemo(() => {
    const clocks = { ...state.clocks };
    if (state.status === 'active' && state.turn) {
      clocks[state.turn] = Math.max(
        0,
        clocks[state.turn] - (Date.now() - clockBaseRef.current),
      );
    }
    return clocks;
    // clockTick intentionally drives the countdown between server updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.clocks, state.turn, state.status, clockTick]);

  const handleSquare = async (square) => {
    if (!canMove) return;
    if (selected && legal.includes(square)) {
      const from = selected;
      setSelected(null);
      setLegal([]);
      setPending(true);
      setError('');
      try {
        const response = await sendMove({
          roomId: state.roomId,
          from,
          to: square,
          promotion: 'q',
        });
        if (response.state) onState?.(response.state);
      } catch (nextError) {
        setError(nextError.message);
      } finally {
        setPending(false);
      }
      return;
    }

    const piece = game.get(square);
    if (piece && piece.color === myColor) {
      setSelected(square);
      setLegal(game.moves({ square, verbose: true }).map((move) => move.to));
    } else {
      setSelected(null);
      setLegal([]);
    }
  };

  const submitChat = async (event) => {
    event.preventDefault();
    const message = chatText.trim();
    if (!message || chatBusy) return;
    setChatBusy(true);
    setError('');
    try {
      await sendChat({ roomId: state.roomId, message });
      setChatText('');
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setChatBusy(false);
    }
  };

  const handleResign = async () => {
    if (!confirmResign) {
      setConfirmResign(true);
      return;
    }
    setConfirmResign(false);
    setActionBusy(true);
    setError('');
    try {
      const response = await resignGame({ roomId: state.roomId });
      if (response.state) onState?.(response.state);
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDraw = async () => {
    setActionBusy(true);
    setError('');
    try {
      const response = await offerDraw({ roomId: state.roomId });
      if (response.state) onState?.(response.state);
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setActionBusy(false);
    }
  };

  const answerDraw = async (accept) => {
    setActionBusy(true);
    setError('');
    try {
      const response = await respondToDraw({ roomId: state.roomId, accept });
      if (response.state) onState?.(response.state);
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRematch = async () => {
    setActionBusy(true);
    setError('');
    try {
      const response = await requestRematch({ roomId: state.roomId });
      if (response.state) onState?.(response.state);
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleLeave = async () => {
    setLeaveBusy(true);
    try {
      await leaveRoom();
    } catch {
      /* leaving locally is still preferable to trapping the player in a room */
    } finally {
      setLeaveBusy(false);
      onLeave?.();
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* code stays visible for manual copy */
    }
  };

  const movePairs = [];
  for (let index = 0; index < state.moves.length; index += 2) {
    movePairs.push({
      number: index / 2 + 1,
      white: state.moves[index],
      black: state.moves[index + 1],
    });
  }

  const result = state.result;
  const outcome = !result
    ? null
    : !result.winner
      ? 'draw'
      : result.winner === myColor
        ? 'win'
        : spectator
          ? 'finished'
          : 'loss';
  const myRematch = state.rematchRequests.some(
    (entry) => entry.sessionId === session?.sessionId,
  );
  const opponentRematch = state.rematchRequests.some(
    (entry) => entry.sessionId !== session?.sessionId,
  );
  const drawFromOpponent =
    Boolean(state.drawOffer) && Boolean(myColor) && state.drawOffer.color !== myColor;
  const drawFromMe =
    Boolean(state.drawOffer) && Boolean(myColor) && state.drawOffer.color === myColor;

  const turnPlayer = state.players[state.turn];
  const statusText =
    state.status === 'waiting'
      ? 'Waiting for an opponent to take the seat.'
      : state.status === 'finished'
        ? result?.winnerName
          ? `${result.winnerName} won by ${String(result.reasonText || '').toLowerCase()}.`
          : `${result?.reasonText || 'Draw'} — the game is drawn.`
        : spectator
          ? `Spectating · ${turnPlayer?.displayName || 'White'} to move.`
          : state.turn === myColor
            ? 'Your move.'
            : `${opponent?.displayName || 'Opponent'} is thinking.`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-coal px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.24em] text-gold">
              <Radio className="h-3 w-3 animate-pulse" />
              Live room
            </span>
            <span className="border border-white/15 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-fog">
              {state.visibility}
            </span>
            {spectator ? (
              <span className="flex items-center gap-1 border border-white/15 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-bone/60">
                <Eye className="h-2.5 w-2.5" /> Spectator
              </span>
            ) : (
              <span className="border border-gold/50 bg-gold/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-gold">
                You play {myColor === 'w' ? 'white' : 'black'}
              </span>
            )}
          </div>
          <h3 className="mt-2 truncate font-display text-2xl font-bold uppercase tracking-wide text-bone">
            {state.name}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] font-bold uppercase tracking-[0.18em] text-fog">
            <span>{state.timeControl.label} time control</span>
            <span>Round {state.round}</span>
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {state.spectators.length} watching
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={copyCode}
            className="flex items-center gap-2 border border-gold/40 px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.2em] text-gold transition-colors hover:bg-gold hover:text-ink"
            title="Copy invitation code"
          >
            <span className="font-display text-sm tracking-[0.22em]">{state.code}</span>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={handleLeave}
            disabled={leaveBusy}
            className="flex items-center gap-2 border border-white/20 px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.2em] text-bone/70 transition-colors hover:border-red-300/60 hover:text-red-200 disabled:opacity-50"
          >
            {leaveBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
            Leave
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 border border-red-300/40 bg-red-400/10 px-4 py-3 text-xs leading-relaxed text-red-100">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className="mx-auto w-full max-w-[640px] space-y-3">
            <PlayerCard
              player={myColor === 'b' ? state.players.b : myColor === 'w' ? state.players.w : state.players.b}
              color={myColor === 'b' || myColor === 'w' ? myColor : 'b'}
              active={state.status === 'active' && state.turn === (myColor || 'b')}
              clock={displayClocks[myColor || 'b']}
              isYou={Boolean(myColor)}
              label={myColor ? 'Your seat' : 'Black'}
            />
            <ChessBoard
              fen={state.fen}
              selected={selected}
              legalTargets={legal}
              lastMove={state.lastMove}
              checkSquare={checkSquare}
              onSquareClick={handleSquare}
              disabled={!canMove}
              orientation={myColor === 'b' ? 'b' : 'w'}
            />
            <PlayerCard
              player={myColor ? opponent : state.players.w}
              color={opponentColor}
              active={state.status === 'active' && state.turn === opponentColor}
              clock={displayClocks[opponentColor]}
              isYou={false}
              label={myColor ? 'Opponent' : 'White'}
            />
          </div>

          <div className="border border-white/10 bg-coal px-4 py-3 text-center">
            <p className="flex flex-wrap items-center justify-center gap-2 text-sm text-bone/75">
              {state.status === 'active' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />}
              {statusText}
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />}
            </p>
          </div>

          {drawFromOpponent && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-gold/10 px-4 py-3">
              <p className="text-sm text-bone/80">
                {state.drawOffer.displayName} offers a draw.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => answerDraw(true)}
                  disabled={actionBusy}
                  className="bg-gold px-3 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-ink disabled:opacity-50"
                >
                  Accept draw
                </button>
                <button
                  onClick={() => answerDraw(false)}
                  disabled={actionBusy}
                  className="border border-white/20 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-bone/70 disabled:opacity-50"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {result && (
            <div
              className={`flex flex-wrap items-center justify-between gap-4 border px-4 py-4 ${
                outcome === 'win'
                  ? 'border-gold/50 bg-gold/10'
                  : outcome === 'loss'
                    ? 'border-red-300/40 bg-red-400/10'
                    : 'border-white/15 bg-white/[0.04]'
              }`}
            >
              <div>
                <p className="font-display text-xl font-bold uppercase tracking-wide text-bone">
                  {outcome === 'win'
                    ? 'Victory'
                    : outcome === 'loss'
                      ? 'Defeat'
                      : outcome === 'draw'
                        ? 'Draw'
                        : 'Game finished'}
                </p>
                <p className="mt-1 text-sm text-bone/65">{statusText}</p>
              </div>
              {!spectator && (
                <button
                  onClick={handleRematch}
                  disabled={actionBusy || myRematch}
                  className="flex items-center gap-2 bg-bone px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.2em] text-ink transition-colors hover:bg-gold disabled:cursor-wait disabled:opacity-60"
                >
                  {actionBusy || myRematch ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  {myRematch
                    ? opponentRematch
                      ? 'Starting…'
                      : 'Rematch requested'
                    : opponentRematch
                      ? 'Accept rematch'
                      : 'Rematch'}
                </button>
              )}
            </div>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          {!spectator && state.status === 'active' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleDraw}
                disabled={actionBusy || Boolean(state.drawOffer)}
                className="flex items-center justify-center gap-2 border border-white/20 px-3 py-3 text-[9px] font-bold uppercase tracking-[0.2em] text-bone transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {drawFromMe ? 'Draw offered' : 'Offer draw'}
              </button>
              <button
                onClick={handleResign}
                disabled={actionBusy}
                className={`flex items-center justify-center gap-2 border px-3 py-3 text-[9px] font-bold uppercase tracking-[0.2em] transition-colors disabled:opacity-50 ${
                  confirmResign
                    ? 'border-red-300/60 bg-red-400/10 text-red-200'
                    : 'border-white/20 text-bone hover:border-red-300/60 hover:text-red-200'
                }`}
              >
                {actionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Flag className="h-3.5 w-3.5" />}
                {confirmResign ? 'Confirm resign' : 'Resign'}
              </button>
            </div>
          )}

          <div className="border border-white/10 bg-coal">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <p className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-fog">
                <Crown className="h-3.5 w-3.5 text-gold" /> Moves
              </p>
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-fog/70">
                {state.moves.length} plies
              </span>
            </div>
            <div className="max-h-44 overflow-y-auto px-4 py-3">
              {movePairs.length === 0 ? (
                <p className="py-4 text-center text-xs text-bone/40">
                  No moves yet. White opens the game.
                </p>
              ) : (
                <ol className="space-y-1 text-sm">
                  {movePairs.map((pair) => (
                    <li key={pair.number} className="grid grid-cols-[28px_1fr_1fr] gap-2 py-0.5">
                      <span className="text-fog/70">{pair.number}.</span>
                      <span className="font-medium text-bone">{pair.white}</span>
                      <span className="text-bone/60">{pair.black || ''}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <div className="flex min-h-[280px] flex-1 flex-col border border-white/10 bg-coal">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <p className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-fog">
                <MessageSquare className="h-3.5 w-3.5 text-gold" /> Match chat
              </p>
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.18em] text-fog/70">
                <Clock className="h-3 w-3" /> Live
              </span>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
              {state.chat.length === 0 ? (
                <p className="py-6 text-center text-xs text-bone/40">
                  Say hello to the table. Chat is delivered in real time.
                </p>
              ) : (
                state.chat.map((message) => (
                  <div key={message.id} className="text-sm">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-gold">{message.from.displayName}</span>
                      {message.spectator && (
                        <span className="border border-white/15 px-1 py-0.5 text-[7px] font-bold uppercase tracking-[0.15em] text-fog">
                          Watch
                        </span>
                      )}
                      <span className="text-[8px] font-bold uppercase tracking-[0.15em] text-fog/60">
                        {message.color === 'w' ? 'White' : message.color === 'b' ? 'Black' : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-[13px] leading-relaxed text-bone/75">
                      {message.text}
                    </p>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={submitChat} className="border-t border-white/10 p-3">
              <div className="flex items-center gap-2">
                <input
                  value={chatText}
                  onChange={(event) => setChatText(event.target.value.slice(0, 240))}
                  placeholder="Message the table…"
                  aria-label="Match chat message"
                  className="min-w-0 flex-1 border border-white/15 bg-white/[0.04] px-3 py-2.5 text-sm text-bone outline-none transition-colors placeholder:text-fog/45 focus:border-gold"
                />
                <button
                  type="submit"
                  disabled={chatBusy || !chatText.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center bg-gold text-ink transition-colors hover:bg-bone disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send chat message"
                >
                  {chatBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </form>
          </div>

          <p className="flex items-start gap-2 border border-white/10 px-3 py-2.5 text-[10px] leading-relaxed text-fog/70">
            <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-gold" />
            Every move and clock tick is validated on the server. Reconnect within
            the grace period to resume automatically.
          </p>
        </aside>
      </div>
    </div>
  );
}
