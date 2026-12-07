import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { CheckCircle2, Lightbulb, RotateCcw, ChevronRight, Puzzle, CircleX } from 'lucide-react';
import ChessBoard from '../chess/ChessBoard.jsx';
import { PUZZLES } from '../../data/puzzles.js';

const WRONG_DELAY = 900;

export default function PuzzleTrainer({ onSolved }) {
  const [index, setIndex] = useState(0);
  const [solvedIds, setSolvedIds] = useState([]);
  const [game, setGame] = useState(() => new Chess(PUZZLES[0].fen));
  const [fen, setFen] = useState(PUZZLES[0].fen);
  const [selected, setSelected] = useState(null);
  const [legal, setLegal] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [state, setState] = useState('open'); // open | wrong | solved
  const [message, setMessage] = useState('');
  const [showHint, setShowHint] = useState(false);
  const timerRef = useRef(null);

  const puzzle = PUZZLES[index];

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const loadPuzzle = useCallback((nextIndex) => {
    clearTimeout(timerRef.current);
    const next = PUZZLES[nextIndex];
    const fresh = new Chess(next.fen);
    setIndex(nextIndex);
    setGame(fresh);
    setFen(fresh.fen());
    setSelected(null);
    setLegal([]);
    setLastMove(null);
    setState('open');
    setMessage('');
    setShowHint(false);
  }, []);

  const checkSquare = useMemo(() => {
    const probe = new Chess(fen);
    if (!probe.inCheck()) return null;
    for (const row of probe.board()) {
      for (const sq of row) {
        if (sq && sq.type === 'k' && sq.color === probe.turn()) return sq.square;
      }
    }
    return null;
  }, [fen]);

  const solve = (move) => {
    const firstSolve = !solvedIds.includes(puzzle.id);
    setState('solved');
    setMessage(`${move.san} — that is checkmate. Well spotted.`);
    setSolvedIds((ids) => (ids.includes(puzzle.id) ? ids : [...ids, puzzle.id]));
    if (firstSolve) {
      onSolved?.({
        type: 'puzzle',
        title: puzzle.title,
        opponent: puzzle.theme,
        result: 'solved',
        moves: game.history().length,
      });
    }
  };

  const handleSquare = (square) => {
    if (state !== 'open') return;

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

      if (game.isCheckmate()) {
        solve(move);
      } else {
        setState('wrong');
        setMessage('Legal move — but not mate. Look at the king’s escape squares.');
        timerRef.current = setTimeout(() => {
          game.undo();
          setFen(game.fen());
          setLastMove(null);
          setState('open');
          setMessage('');
        }, WRONG_DELAY);
      }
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

  const retry = () => loadPuzzle(index);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="mx-auto w-full max-w-[640px]">
        <ChessBoard
          fen={fen}
          selected={selected}
          legalTargets={legal}
          lastMove={lastMove}
          checkSquare={checkSquare}
          onSquareClick={handleSquare}
          disabled={state !== 'open'}
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-fog">
            {puzzle.idea}
          </p>
          <button
            onClick={retry}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-bone/60 transition-colors hover:text-gold"
          >
            <RotateCcw className="h-3 w-3" />
            Reset position
          </button>
        </div>
      </div>

      <aside className="flex flex-col gap-4">
        <div className="border border-white/10 bg-coal p-5">
          <div className="flex items-center gap-2 text-gold">
            <Puzzle className="h-4 w-4" />
            <p className="text-[10px] font-bold uppercase tracking-[0.3em]">Puzzle {index + 1} / {PUZZLES.length}</p>
          </div>
          <h3 className="mt-3 font-display text-2xl font-bold uppercase tracking-wide text-bone">
            {puzzle.title}
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="border border-white/15 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-fog">
              {puzzle.theme}
            </span>
            <span className="border border-gold/40 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-gold">
              {puzzle.difficulty}
            </span>
          </div>

          {state === 'solved' ? (
            <div className="mt-5 border border-gold/40 bg-gold/10 px-4 py-4">
              <p className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-gold">
                <CheckCircle2 className="h-4 w-4" />
                Solved
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-bone/75">{message}</p>
              <button
                onClick={() => loadPuzzle((index + 1) % PUZZLES.length)}
                className="mt-4 flex w-full items-center justify-center gap-2 bg-bone px-4 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-ink transition-colors hover:bg-gold"
              >
                Next puzzle
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : state === 'wrong' ? (
            <div className="mt-5 flex items-start gap-2 border border-red-300/40 bg-red-400/10 px-4 py-3">
              <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
              <p className="text-sm leading-relaxed text-red-100/90">{message}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm leading-relaxed text-bone/65">
              Find the move that delivers immediate checkmate. Tap a white piece,
              then its destination square.
            </p>
          )}

          {state !== 'solved' && (
            <button
              onClick={() => setShowHint((v) => !v)}
              className="mt-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-gold transition-colors hover:text-bone"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {showHint ? 'Hide hint' : 'Show hint'}
            </button>
          )}
          {showHint && state !== 'solved' && (
            <p className="mt-2 border-l border-gold/50 pl-3 font-serif text-base italic leading-snug text-bone/70">
              {puzzle.hint}
            </p>
          )}
        </div>

        <div className="border border-white/10 bg-coal p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-fog">Puzzle set</p>
          <ul className="mt-3 space-y-2">
            {PUZZLES.map((item, i) => {
              const done = solvedIds.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    onClick={() => loadPuzzle(i)}
                    className={`flex w-full items-center justify-between gap-3 border px-3 py-2.5 text-left text-sm transition-colors ${
                      i === index
                        ? 'border-gold/60 bg-gold/10 text-bone'
                        : 'border-white/10 text-bone/60 hover:border-white/25 hover:text-bone'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-[10px] font-bold tracking-[0.2em] text-fog">
                        0{i + 1}
                      </span>
                      {item.title}
                    </span>
                    {done && <CheckCircle2 className="h-4 w-4 text-gold" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
  );
}
