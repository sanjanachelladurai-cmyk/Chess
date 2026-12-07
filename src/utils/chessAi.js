import { Chess } from 'chess.js';

const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

function evaluateWhite(game) {
  const board = game.board();
  let score = 0;
  for (const row of board) {
    for (const square of row) {
      if (!square) continue;
      const value = VALUES[square.type] ?? 0;
      score += square.color === 'w' ? value : -value;
    }
  }
  if (game.isCheckmate()) score += game.turn() === 'w' ? -MATE : MATE;
  return score;
}

function search(game, depth, alpha, beta, aiSign) {
  if (game.isCheckmate()) return (game.turn() === 'w' ? -1 : 1) * MATE * aiSign;
  if (game.isDraw()) return 0;
  if (depth === 0) return evaluateWhite(game) * aiSign;

  const moves = game.moves({ verbose: true });
  if (!moves.length) return evaluateWhite(game) * aiSign;

  // Explore captures first so alpha-beta prunes effectively.
  moves.sort(
    (a, b) => (b.captured ? VALUES[b.captured] : 0) - (a.captured ? VALUES[a.captured] : 0),
  );

  let best = -Infinity;
  for (const move of moves) {
    game.move(move);
    const score = search(game, depth - 1, alpha, beta, aiSign);
    game.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Picks a move for the side whose turn it currently is.
 * Chess.js is mutated during search but always restored via undo().
 */
export function chooseAiMove(game, { depth = 2 } = {}) {
  const moves = game.moves({ verbose: true });
  if (!moves.length) return null;

  const aiSign = game.turn() === 'w' ? 1 : -1;
  moves.sort(
    (a, b) => (b.captured ? VALUES[b.captured] : 0) - (a.captured ? VALUES[a.captured] : 0),
  );

  let bestScore = -Infinity;
  let candidates = [];

  for (const move of moves) {
    game.move(move);
    const score = search(game, depth - 1, -Infinity, Infinity, aiSign);
    game.undo();

    // Small random tie-breaker keeps games varied without weakening play much.
    const jittered = score + Math.random() * 6;
    if (jittered > bestScore + 0.001) {
      bestScore = jittered;
      candidates = [move];
    } else if (Math.abs(jittered - bestScore) <= 0.001) {
      candidates.push(move);
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)] || null;
}

export function gameResult(game, playerColor = 'w') {
  if (game.isCheckmate()) {
    return game.turn() === playerColor ? 'loss' : 'win';
  }
  if (game.isDraw() || game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial()) {
    return 'draw';
  }
  return null;
}

export function createGame() {
  return new Chess();
}
