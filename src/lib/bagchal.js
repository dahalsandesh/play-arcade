// Authentic Nepali Bagchal (Tigers & Goats) 5x5 engine + Minimax alpha-beta AI.
// Nodes 0..24 (row = Math.floor(i/5), col = i%5).
// Orthogonal moves everywhere; diagonal moves where (row + col) % 2 === 0.

export function getNeighbors(idx) {
  const r = Math.floor(idx / 5);
  const c = idx % 5;
  const out = [];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  if ((r + c) % 2 === 0) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) out.push(nr * 5 + nc);
  }
  return out;
}

export function getJumps(idx) {
  const r = Math.floor(idx / 5);
  const c = idx % 5;
  const out = [];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  if ((r + c) % 2 === 0) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  for (const [dr, dc] of dirs) {
    const mr = r + dr;
    const mc = c + dc;
    const lr = r + dr * 2;
    const lc = c + dc * 2;
    if (lr >= 0 && lr < 5 && lc >= 0 && lc < 5) {
      out.push({ mid: mr * 5 + mc, to: lr * 5 + lc });
    }
  }
  return out;
}

export const INITIAL_BAGCHAL = () => {
  const board = Array(25).fill(null);
  board[0] = 'T'; board[4] = 'T'; board[20] = 'T'; board[24] = 'T';
  return {
    board,
    goatsLeft: 20, // goats left to place
    captured: 0,
    turn: 'G', // Goats always move first
    winner: null, // 'T' | 'G' | null
  };
};

export function getLegalMoves(state) {
  const moves = [];
  const { board, goatsLeft, turn } = state;

  if (turn === 'G') {
    if (goatsLeft > 0) {
      for (let i = 0; i < 25; i++) if (!board[i]) moves.push({ type: 'place', to: i });
    } else {
      for (let i = 0; i < 25; i++) {
        if (board[i] !== 'G') continue;
        for (const n of getNeighbors(i)) if (!board[n]) moves.push({ type: 'move', from: i, to: n });
      }
    }
  } else {
    for (let i = 0; i < 25; i++) {
      if (board[i] !== 'T') continue;
      for (const j of getJumps(i)) {
        if (board[j.mid] === 'G' && !board[j.to]) moves.push({ type: 'capture', from: i, mid: j.mid, to: j.to });
      }
      for (const n of getNeighbors(i)) {
        if (!board[n]) moves.push({ type: 'move', from: i, to: n });
      }
    }
  }
  return moves;
}

export function applyMove(state, move) {
  const board = [...state.board];
  let goatsLeft = state.goatsLeft;
  let captured = state.captured;

  if (move.type === 'place') {
    board[move.to] = 'G';
    goatsLeft -= 1;
  } else if (move.type === 'move') {
    board[move.to] = board[move.from];
    board[move.from] = null;
  } else if (move.type === 'capture') {
    board[move.to] = 'T';
    board[move.from] = null;
    board[move.mid] = null;
    captured += 1;
  }

  const nextTurn = state.turn === 'G' ? 'T' : 'G';
  const next = { board, goatsLeft, captured, turn: nextTurn, winner: null };

  if (captured >= 5) {
    next.winner = 'T';
  } else if (nextTurn === 'T' && getLegalMoves(next).length === 0) {
    next.winner = 'G';
  } else if (nextTurn === 'G' && getLegalMoves(next).length === 0) {
    next.winner = 'T';
  }
  return next;
}

function tigerMobility(board) {
  let mob = 0;
  let trapped = 0;
  let threats = 0;
  for (let i = 0; i < 25; i++) {
    if (board[i] !== 'T') continue;
    let m = 0;
    for (const n of getNeighbors(i)) if (!board[n]) m += 1;
    for (const j of getJumps(i)) {
      if (board[j.mid] === 'G' && !board[j.to]) { m += 2; threats += 1; }
    }
    mob += m;
    if (m === 0) trapped += 1;
  }
  return { mob, trapped, threats };
}

// Positive score favors Tigers, negative favors Goats
function evaluate(state) {
  if (state.winner === 'T') return 100000 - state.captured;
  if (state.winner === 'G') return -100000;
  const { mob, trapped, threats } = tigerMobility(state.board);
  return state.captured * 1400 + threats * 180 + mob * 35 - trapped * 650;
}

function minimax(state, depth, alpha, beta, maximizing) {
  if (depth === 0 || state.winner) return evaluate(state);
  const moves = getLegalMoves(state);
  if (!moves.length) return state.turn === 'T' ? -100000 : 100000;

  // Order captures first for faster alpha-beta pruning
  moves.sort((a, b) => (b.type === 'capture' ? 1 : 0) - (a.type === 'capture' ? 1 : 0));

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = minimax(applyMove(state, m), depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    const val = minimax(applyMove(state, m), depth - 1, alpha, beta, true);
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

export function pickAiMove(state, difficulty = 'medium') {
  const moves = getLegalMoves(state);
  if (!moves.length) return null;

  if (difficulty === 'easy') {
    const captures = moves.filter((m) => m.type === 'capture');
    if (captures.length && Math.random() < 0.45) return captures[Math.floor(Math.random() * captures.length)];
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === 'hard' ? 3 : 2;
  const maximizing = state.turn === 'T';
  let bestMove = moves[0];
  let bestScore = maximizing ? -Infinity : Infinity;

  // Shuffle slightly for variety among equal-score moves
  const ordered = [...moves].sort(() => Math.random() - 0.5).sort((a, b) => (b.type === 'capture' ? 1 : 0) - (a.type === 'capture' ? 1 : 0));
  const pool = ordered.slice(0, state.goatsLeft > 12 ? 16 : ordered.length);

  for (const m of pool) {
    const score = minimax(applyMove(state, m), depth - 1, -Infinity, Infinity, !maximizing);
    if (maximizing ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }
  return bestMove;
}
