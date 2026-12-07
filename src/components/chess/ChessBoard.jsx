import { useMemo } from 'react';
import { Chess } from 'chess.js';

const GLYPHS = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export default function ChessBoard({
  fen,
  selected = null,
  legalTargets = [],
  lastMove = null,
  checkSquare = null,
  onSquareClick,
  disabled = false,
  orientation = 'w',
  className = '',
}) {
  const board = useMemo(() => {
    try {
      return new Chess(fen).board();
    } catch {
      return [];
    }
  }, [fen]);

  const targets = new Set(legalTargets);
  const flipped = orientation === 'b';
  const rows = flipped ? [...board].reverse() : board;

  return (
    <div className={`board-shell ${className}`} data-orientation={flipped ? 'black' : 'white'}>
      <div className="board-grid" role="grid" aria-label={`Chess board from ${flipped ? 'black' : 'white'}'s side`}>
        {rows.map((row, displayRowIndex) => {
          const actualRowIndex = flipped ? 7 - displayRowIndex : displayRowIndex;
          const rank = 8 - actualRowIndex;
          const columns = flipped ? [...row].reverse() : row;

          return columns.map((square, displayFileIndex) => {
            const actualFileIndex = flipped ? 7 - displayFileIndex : displayFileIndex;
            const name = `${FILES[actualFileIndex]}${rank}`;
            const light = (actualFileIndex + rank) % 2 === 0;
            const isSelected = selected === name;
            const isTarget = targets.has(name);
            const isLast = lastMove && (lastMove.from === name || lastMove.to === name);
            const isCheck = checkSquare === name;
            const canClick = !disabled && Boolean(onSquareClick);

            return (
              <button
                type="button"
                key={name}
                role="gridcell"
                onClick={() => canClick && onSquareClick(name)}
                disabled={!canClick}
                aria-label={`${name}${square ? `, ${square.color === 'w' ? 'white' : 'black'} ${square.type}` : ', empty'}`}
                className={`board-square ${light ? 'board-light' : 'board-dark'} ${
                  canClick ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {isLast && <span className="board-lastmove" aria-hidden="true" />}
                {isSelected && <span className="board-selected" aria-hidden="true" />}
                {isCheck && <span className="board-check" aria-hidden="true" />}

                {square && (
                  <span
                    className={`board-piece ${square.color === 'w' ? 'piece-white' : 'piece-black'}`}
                    aria-hidden="true"
                  >
                    {GLYPHS[square.type]}
                  </span>
                )}

                {isTarget && (
                  <span
                    className={square ? 'board-capture' : 'board-dot'}
                    aria-hidden="true"
                  />
                )}

                {displayFileIndex === 0 && (
                  <span className={`board-coord board-coord-rank ${light ? 'text-[#3a352d]' : 'text-white/45'}`}>
                    {rank}
                  </span>
                )}
                {displayRowIndex === 7 && (
                  <span className={`board-coord board-coord-file ${light ? 'text-[#3a352d]' : 'text-white/45'}`}>
                    {FILES[actualFileIndex]}
                  </span>
                )}
              </button>
            );
          });
        })}
      </div>
    </div>
  );
}
