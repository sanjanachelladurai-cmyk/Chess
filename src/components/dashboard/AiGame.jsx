import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { RotateCcw, Flag, Bot, Loader2, Sparkles } from 'lucide-react';
import ChessBoard from '../chess/ChessBoard.jsx';
import { chooseAiMove, gameResult } from '../../utils/chessAi.js';

const RESULT_COPY = {
  win: { title: 'Victory', text: 'Checkmate — the AI tips its king.', tone: 'text-gold' },
  loss: { title: 'Defeat', text: 'A loss this time. Study the position and take the rematch.', tone: 'text-red-300' },
  draw: { title: 'Draw', text: 'A balanced battle. Neither side gave ground.', tone: 'text-bone' },
};

export default function AiGame({ session, onMatchComplete }) {
  const gameRef = useRef(new Chess());
  const timerRef = useRef(null);
  const recordedRef = useRef(false);

  const [fen, setFen] = useState(gameRef.current.fen());
  const [selected, setSelected] = useState(null);
  const [legal, setLegal] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [phase, setPhase] = useState('player'); // player | ai | over
  const [result, setResult] = useState(null);
  const [resigned, setResigned] = useState(false);
  const [log, setLog] = useState([]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const checkSquare = useMemo(() => {
    const probe = new Chess(fen);
    if (!probe.inCheck()) return null;
    const color = probe.turn();
    for (const row of probe.board()) {
      for (const sq of row) {
        if (sq && sq.type === 'k' && sq.color === color) return sq.square;
      }
    }
    return null;
  }, [fen]);

  const isGuest = session?.role === 'guest';

  const finishIfOver = useCallback(
    (game) => {
      const res = gameResult(game, 'w');
      if (!res) return false;
      setResult(res);
      setPhase('over');
      if (!recordedRef.current) {
        recordedRef.current = true;
        onMatchComplete?.({
          type: 'ai',
          title: 'Match vs ChessVerse AI',
          opponent: 'ChessVerse AI',
          result: res,
          moves: game.history().length,
        });
      }
      return true;
    },
    [onMatchComplete],
  );

  const scheduleAi = useCallback(() => {
    setPhase('ai');
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const game = gameRef.current;
      const move = chooseAiMove(game, { depth: 2 });
      if (move) {
        try {
          game.move(move);
        } catch {
          /* search state is always restored; ignore stale move */
        }
        setLastMove({ from: move.from, to: move.to });
        setFen(game.fen());
        setLog(game.history());
      }
      if (!finishIfOver(game)) setPhase('player');
    }, 480);
  }, [finishIfOver]);

  const handleSquare = (square) => {
    if (phase !== 'player' || result) return;
    const game = gameRef.current;

    if (selected && legal.includes(square)) {
      let move;
      try {
        move = game.move({ from: selected, to: square, promotion: 'q' });
      } catch {
        return;
      }
      setSelected(null);
      setLegal([]);
      if (!move) return;
      setLastMove({ from: move.from, to: move.to });
      setFen(game.fen());
      setLog(game.history());
      if (!finishIfOver(game)) scheduleAi();
      return;
    }

    const piece = game.get(square);
    if (piece && piece.color === 'w') {
      setSelected(square);
      setLegal(game.moves({ square, verbose: true }).map((m) => m.to));
    } else {
      setSelected(null);
      setLegal([]);
    }
  };

  const reset = () => {
    clearTimeout(timerRef.current);
    gameRef.current = new Chess();
    recordedRef.current = false;
    setFen(gameRef.current.fen());
    setSelected(null);
    setLegal([]);
    setLastMove(null);
    setPhase('player');
    setResult(null);
    setResigned(false);
    setLog([]);
  };

  const resign = () => {
    if (result) return;
    clearTimeout(timerRef.current);
    setResult('loss');
    setResigned(true);
    setPhase('over');
    if (!recordedRef.current) {
      recordedRef.current = true;
      onMatchComplete?.({
        type: 'ai',
        title: 'Match vs ChessVerse AI',
        opponent: 'ChessVerse AI',
        result: 'loss',
        moves: gameRef.current.history().length,
      });
    }
  };

  const statusText =
    phase === 'over'
      ? result === 'win'
        ? 'Checkmate — you win.'
        : result === 'loss'
          ? resigned
            ? 'You resigned the game.'
            : 'Checkmate — the AI wins.'
          : 'The game is drawn.'
      : phase === 'ai'
        ? 'The AI is thinking…'
        : checkSquare
          ? 'You are in check — find your escape.'
          : 'Your move. You play white.';

  const movePairs = [];
  for (let i = 0; i < log.length; i += 2) {
    movePairs.push({ n: i / 2 + 1, white: log[i], black: log[i + 1] });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_290px]">
      <div className="mx-auto w-full max-w-[640px]">
        <ChessBoard
          fen={fen}
          selected={selected}
          legalTargets={legal}
          lastMove={lastMove}
          checkSquare={checkSquare}
          onSquareClick={handleSquare}
          disabled={phase !== 'player' || Boolean(result)}
        />
      </div>

      <aside className="flex flex-col gap-4">
        <div className="border border-white/10 bg-coal p-5">
          <div className="flex items-center gap-2 text-gold">
            <Bot className="h-4 w-4" />
            <p className="text-[10px] font-bold uppercase tracking-[0.3em]">ChessVerse AI</p>
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm leading-relaxed text-bone/80">
            {phase === 'ai' && <Loader2 className="h-4 w-4 animate-spin text-gold" />}
            {statusText}
          </p>
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-[10px] font-bold uppercase tracking-[0.22em] text-fog">
            <span>You · White</span>
            <span>AI · Black</span>
          </div>
        </div>

        {result && (
          <div className="border border-gold/40 bg-gold/10 p-5">
            <p className={`font-display text-xl font-bold uppercase tracking-wide ${RESULT_COPY[result].tone}`}>
              {RESULT_COPY[result].title}
            </p>
            <p className="mt-1 text-sm text-bone/75">{RESULT_COPY[result].text}</p>
          </div>
        )}

        <div className="flex-1 border border-white/10 bg-coal p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-fog">Moves</p>
          <div className="mt-3 max-h-56 overflow-y-auto pr-1">
            {movePairs.length === 0 ? (
              <p className="text-sm text-bone/40">No moves yet — open with your favourite.</p>
            ) : (
              <ol className="space-y-1 text-sm">
                {movePairs.map((pair) => (
                  <li key={pair.n} className="grid grid-cols-[28px_1fr_1fr] gap-2 py-0.5">
                    <span className="text-fog/70">{pair.n}.</span>
                    <span className="font-medium text-bone">{pair.white}</span>
                    <span className="text-bone/60">{pair.black || ''}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={reset}
            className="flex items-center justify-center gap-2 border border-white/20 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.22em] text-bone transition-colors hover:border-bone hover:bg-white/5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New game
          </button>
          <button
            onClick={resign}
            disabled={Boolean(result)}
            className="flex items-center justify-center gap-2 border border-white/20 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.22em] text-bone transition-colors hover:border-red-300/60 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Flag className="h-3.5 w-3.5" />
            Resign
          </button>
        </div>

        {isGuest && (
          <p className="flex items-start gap-2 border border-gold/20 bg-gold/[0.06] px-4 py-3 text-xs leading-relaxed text-bone/60">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
            This result is kept in your temporary guest session. Create an account to keep it.
          </p>
        )}
      </aside>
    </div>
  );
}
