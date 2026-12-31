import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_BAGCHAL, applyMove, getJumps, getLegalMoves, getNeighbors, pickAiMove } from '../src/lib/bagchal.js';

test('Bagchal starts with 4 corner tigers, 20 goats to place, goat turn', () => {
  const s = INITIAL_BAGCHAL();
  assert.equal(s.board.filter((x) => x === 'T').length, 4);
  assert.equal(s.goatsLeft, 20);
  assert.equal(s.turn, 'G');
  assert.equal(getLegalMoves(s).length, 21); // 25 - 4 occupied corners
});

test('Diagonal moves exist only on even parity nodes (row+col even)', () => {
  assert.equal(getNeighbors(0).length, 3); // corner: right, down, diag
  assert.equal(getNeighbors(1).length, 3); // odd parity edge: left, right, down (NO diag!)
  assert.equal(getNeighbors(12).length, 8); // center node: all 8 directions
  assert.ok(getJumps(0).some((j) => j.mid === 6 && j.to === 12));
});

test('Tiger jump-capture removes goat and increments captured count', () => {
  let s = INITIAL_BAGCHAL();
  s = applyMove(s, { type: 'place', to: 1 }); // goat adjacent to corner tiger 0
  const cap = getLegalMoves(s).find((m) => m.type === 'capture' && m.from === 0 && m.mid === 1 && m.to === 2);
  assert.ok(cap, 'Tiger should have jump-capture over node 1 to 2');
  const after = applyMove(s, cap);
  assert.equal(after.captured, 1);
  assert.equal(after.board[1], null);
  assert.equal(after.board[2], 'T');
});

test('Minimax hard AI picks capturing move for tiger immediately', () => {
  let s = INITIAL_BAGCHAL();
  s = applyMove(s, { type: 'place', to: 1 });
  const move = pickAiMove(s, 'hard');
  assert.equal(move.type, 'capture');
});
