/**
 * Mate-in-one puzzles. Every position below is verified with chess.js:
 * the intended move ends the game in checkmate. The trainer also requires
 * the user's move itself to deliver mate before marking a puzzle solved.
 */
export const PUZZLES = [
  {
    id: 'back-rank-rook',
    title: 'The Empty Rank',
    theme: 'Back-rank mate',
    difficulty: 'Beginner',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    solution: 'Ra8#',
    hint: 'The eighth rank is open. A rook loves an empty rank.',
    idea: 'White to move. Deliver checkmate in one.',
  },
  {
    id: 'queen-sweep',
    title: 'The Long Reach',
    theme: 'Queen mate',
    difficulty: 'Beginner',
    fen: '6k1/5ppp/8/8/8/6Q1/6PP/6K1 w - - 0 1',
    solution: 'Qb8#',
    hint: 'From the queenside the queen can cover the entire back rank.',
    idea: 'White to move. Deliver checkmate in one.',
  },
  {
    id: 'smothered-knight',
    title: 'The Smothered King',
    theme: 'Smothered mate',
    difficulty: 'Intermediate',
    fen: '6rk/6pp/8/6N1/8/8/5PPP/6K1 w - - 0 1',
    solution: 'Nf7#',
    hint: 'The black king is boxed in by his own pieces. Only a knight can punish that.',
    idea: 'White to move. Deliver checkmate in one.',
  },
];
