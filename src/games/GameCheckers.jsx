import React, { useMemo, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { sfx } from '../lib/sfx.js';

export function CheckersGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const board = gs.board || [];
  const [selected, setSelected] = useState(null);
  const myCol = pid === gs.p1 ? 'r' : pid === gs.p2 ? 'b' : (!gs.p2 ? 'b' : null);
  const isTurn = !gs.winnerName && myCol && gs.turn === myCol;
  const p1Name = room.players.find((p) => p.id === gs.p1)?.name || 'Red';
  const p2Name = room.players.find((p) => p.id === gs.p2)?.name || 'Waiting…';

  const targets = useMemo(() => {
    if (selected == null || !isTurn) return new Set();
    const piece = board[selected];
    if (!piece || piece.toLowerCase() !== myCol) return new Set();
    const r = Math.floor(selected / 8);
    const c = selected % 8;
    const isKing = piece === 'R' || piece === 'B';
    const dirs = isKing ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : (myCol === 'r' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
    const out = new Set();
    for (const [dr, dc] of dirs) {
      const nr = r + dr; const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const ni = nr * 8 + nc;
        if (!board[ni]) out.add(ni);
        else if (board[ni].toLowerCase() !== myCol) {
          const jr = r + dr * 2; const jc = c + dc * 2;
          if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr * 8 + jc]) {
            out.add(jr * 8 + jc);
          }
        }
      }
    }
    return out;
  }, [board, selected, isTurn, myCol]);

  const onTap = (idx) => {
    if (!isTurn) return;
    const p = board[idx];
    if (p && p.toLowerCase() === myCol) {
      sfx.move();
      setSelected(selected === idx ? null : idx);
      return;
    }
    if (selected != null && targets.has(idx)) {
      const isJump = Math.abs(Math.floor(idx / 8) - Math.floor(selected / 8)) === 2;
      if (isJump) sfx.score(); else sfx.move();
      send({ type: 'ck_move', from: selected, to: idx });
      setSelected(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-3 text-xs font-bold text-white">
        <span className="text-rose-400">● {p1Name} ({gs.captured?.r || 0})</span>
        <span>{gs.winnerName ? `🏆 ${gs.winnerName}!` : isTurn ? 'Your move!' : `${gs.turn === 'r' ? p1Name : p2Name}’s turn`}</span>
        <span className="text-sky-400">● {p2Name} ({gs.captured?.b || 0})</span>
      </div>

      <div className="mx-auto aspect-square w-full max-w-[380px] overflow-hidden rounded-2xl border-4 border-[#18181b] shadow-lg">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">
          {board.map((cell, idx) => {
            const r = Math.floor(idx / 8);
            const c = idx % 8;
            const dark = (r + c) % 2 === 1;
            const isSel = selected === idx;
            const isTarget = targets.has(idx);
            const isRed = cell && cell.toLowerCase() === 'r';
            const isKing = cell === 'R' || cell === 'B';
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => { e.preventDefault(); onTap(idx); }}
                className={`relative flex touch-none select-none items-center justify-center ${
                  dark ? 'bg-[#334155]' : 'bg-[#e2e8f0]'
                } ${isSel ? 'ring-2 ring-inset ring-amber-400' : ''}`}
              >
                {isTarget && <span className="h-3.5 w-3.5 rounded-full bg-emerald-400/90 shadow" />}
                {cell && (
                  <span
                    className={`flex h-[76%] w-[76%] items-center justify-center rounded-full border-2 border-white/80 text-xs font-black text-white shadow-md ${
                      isRed ? 'bg-rose-500' : 'bg-sky-500'
                    }`}
                  >
                    {isKing ? '♛' : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {gs.winnerName && (
        <div className="flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
          <span className="inline-flex items-center gap-1.5"><Trophy size={16} /> {gs.winnerName} wins Checkers!</span>
          <button type="button" onClick={() => send({ type: 'ck_next' })} className="inline-flex items-center gap-1 rounded-full bg-[#18181b] px-4 py-1.5 text-white">
            <RotateCcw size={12} /> Rematch
          </button>
        </div>
      )}
    </div>
  );
}
