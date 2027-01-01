import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PaintBucket, SkipForward, Trash2, Trophy, Undo2 } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti } from '../lib/confetti.js';

// Pure client-side BFS canvas flood fill (keeps Cloudflare Worker payload ~30 bytes!)
function hexToRgb(hex) {
  const clean = String(hex || '#18181b').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function floodFillCanvas(ctx, w, h, sx, sy, hexColor) {
  const x0 = Math.max(0, Math.min(w - 1, Math.round(sx)));
  const y0 = Math.max(0, Math.min(h - 1, Math.round(sy)));
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const idx0 = (y0 * w + x0) * 4;
  const tr = d[idx0]; const tg = d[idx0 + 1]; const tb = d[idx0 + 2];
  const [fr, fg, fb] = hexToRgb(hexColor);
  if (Math.abs(tr - fr) < 10 && Math.abs(tg - fg) < 10 && Math.abs(tb - fb) < 10) return;

  const tol = 36;
  const match = (i) =>
    Math.abs(d[i] - tr) <= tol && Math.abs(d[i + 1] - tg) <= tol && Math.abs(d[i + 2] - tb) <= tol;

  const stack = [x0, y0];
  const seen = new Uint8Array(w * h);
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const p = y * w + x;
    if (seen[p]) continue;
    const i = p * 4;
    if (!match(i)) continue;
    seen[p] = 1;
    d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255;
    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }
  ctx.putImageData(img, 0, 0);
}

function applyStrokeOp(ctx, cv, st) {
  if (!st) return;
  if (st.t === 'f') {
    floodFillCanvas(ctx, cv.width, cv.height, st.x, st.y, st.c || '#18181b');
    return;
  }
  if (!st.pts?.length) return;
  ctx.strokeStyle = st.color || '#18181b';
  ctx.lineWidth = st.size || 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  st.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

export function DrawGame({ room, pid, secretWord, wordChoices = [], send, strokesRef }) {
  const gs = room.gameState || {};
  const isDrawer = gs.drawerId === pid;
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const currPts = useRef([]);
  const [color, setColor] = useState('#18181b');
  const [size, setSize] = useState(5);
  const [tool, setTool] = useState('brush'); // 'brush' | 'fill'
  const [guess, setGuess] = useState('');
  const [closeNote, setCloseNote] = useState('');
  const [secsLeft, setSecsLeft] = useState(75);

  const drawerName = room.players.find((p) => p.id === gs.drawerId)?.name || 'Player';
  const alreadyGuessed = (gs.guessedIds || []).includes(pid);
  const maxSecs = gs.phase === 'choosing' ? 12 : 75;

  useEffect(() => {
    const id = setInterval(() => {
      if ((gs.phase === 'drawing' || gs.phase === 'choosing') && gs.endsAt) {
        setSecsLeft(Math.max(0, Math.ceil((gs.endsAt - Date.now()) / 1000)));
      }
    }, 250);
    return () => clearInterval(id);
  }, [gs.phase, gs.endsAt]);

  useEffect(() => {
    if (gs.phase === 'reveal' && (gs.guessedIds || []).length > 0) {
      sfx.win();
      fireConfetti({ particleCount: 45 });
    }
  }, [gs.phase]);

  // Redraw full stroke/fill history on room state update
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const list = gs.strokes || strokesRef.current || [];
    for (const st of list) applyStrokeOp(ctx, cv, st);
  }, [gs.strokes, gs.drawerId, gs.phase, strokesRef]);

  // Subscribe to live stroke/fill & close-guess events
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const onStroke = (e) => applyStrokeOp(ctx, cv, e.detail);
    const onClear = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cv.width, cv.height);
    };
    const onClose = (e) => {
      sfx.pop();
      setCloseNote(`"${e.detail}" is SO close!`);
      setTimeout(() => setCloseNote(''), 2500);
    };
    window.addEventListener('arcade:stroke', onStroke);
    window.addEventListener('arcade:clear', onClear);
    window.addEventListener('arcade:close_guess', onClose);
    return () => {
      window.removeEventListener('arcade:stroke', onStroke);
      window.removeEventListener('arcade:clear', onClear);
      window.removeEventListener('arcade:close_guess', onClose);
    };
  }, []);

  const getPt = (e) => {
    const cv = canvasRef.current;
    const r = cv.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return [((clientX - r.left) / r.width) * cv.width, ((clientY - r.top) / r.height) * cv.height];
  };

  const startDraw = (e) => {
    if (!isDrawer || gs.phase !== 'drawing') return;
    e.preventDefault();
    const pt = getPt(e);
    if (tool === 'fill') {
      const op = { t: 'f', x: Math.round(pt[0]), y: Math.round(pt[1]), c: color };
      applyStrokeOp(canvasRef.current.getContext('2d', { willReadFrequently: true }), canvasRef.current, op);
      sfx.pop();
      send({ type: 'draw_stroke', stroke: op });
      return;
    }
    drawingRef.current = true;
    currPts.current = [pt];
  };

  const moveDraw = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const pt = getPt(e);
    const prev = currPts.current[currPts.current.length - 1];
    currPts.current.push(pt);
    const ctx = canvasRef.current.getContext('2d');
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev[0], prev[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.stroke();
    if (currPts.current.length >= 16) {
      send({ type: 'draw_stroke', stroke: { color, size, pts: currPts.current } });
      currPts.current = [pt];
    }
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (currPts.current.length > 1) {
      send({ type: 'draw_stroke', stroke: { color, size, pts: currPts.current } });
    }
    currPts.current = [];
  };

  const sendGuess = (e) => {
    e.preventDefault();
    if (!guess.trim()) return;
    send({ type: 'chat', text: guess.trim() });
    setGuess('');
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5 rounded-2xl bg-[#18181b] px-4 py-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold">
            {gs.phase === 'reveal'
              ? `Word was: ${gs.lastWord}`
              : gs.phase === 'choosing'
                ? (isDrawer ? 'Pick 1 of 3 words to draw!' : `${drawerName} is picking a word…`)
                : isDrawer
                  ? <>Draw: <span className="text-orange-400">{secretWord || '…'}</span></>
                  : <>Guess {drawerName}’s drawing: <span className="font-mono-num tracking-widest text-amber-300">{gs.wordHint}</span> ({gs.wordLen})</>}
          </div>
          <div className="flex items-center gap-2">
            {(gs.phase === 'drawing' || gs.phase === 'choosing') && (
              <span className={`font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold ${secsLeft <= 15 && gs.phase === 'drawing' ? 'bg-rose-600 text-white' : 'bg-white/10 text-zinc-100'}`}>
                R{gs.round || 1} · {secsLeft}s
              </span>
            )}
            {gs.phase === 'reveal' && (
              <button type="button" onClick={() => send({ type: 'draw_next' })} className="rounded-full bg-orange-500 px-3 py-1 text-xs font-bold text-white">
                Next Turn
              </button>
            )}
          </div>
        </div>
        {(gs.phase === 'drawing' || gs.phase === 'choosing') && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full transition-all duration-200 ${secsLeft <= 15 && gs.phase === 'drawing' ? 'bg-rose-500' : 'bg-amber-400'}`}
              style={{ width: `${Math.min(100, (secsLeft / maxSecs) * 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Skribbl.io 3-Word Choice Overlay */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={640}
          height={380}
          onMouseDown={startDraw}
          onMouseMove={moveDraw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={moveDraw}
          onTouchEnd={endDraw}
          className={`h-auto w-full touch-none rounded-2xl border-2 border-black/15 bg-white shadow-sm ${isDrawer && gs.phase === 'drawing' ? 'cursor-crosshair' : ''}`}
        />

        {gs.phase === 'choosing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#18181b]/90 p-5 text-center text-white backdrop-blur-sm">
            {isDrawer ? (
              <>
                <div className="text-xs font-bold uppercase tracking-widest text-amber-300">Choose Your Word ({secsLeft}s)</div>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {(wordChoices.length ? wordChoices : ['Momo', 'Rocket', 'Guitar']).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => { sfx.pop(); send({ type: 'draw_choose', word: w }); }}
                      className="rounded-2xl border-2 border-white/20 bg-white px-5 py-3 font-display text-lg font-black text-[#18181b] shadow-lg transition hover:-translate-y-0.5 hover:bg-amber-300 active:scale-95"
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="font-display text-2xl font-bold text-amber-200">{drawerName} is choosing a word…</div>
            )}
          </div>
        )}
      </div>

      {closeNote && (
        <div className="rounded-xl bg-amber-100 px-3 py-1.5 text-center text-xs font-black text-amber-900">
          🔥 {closeNote}
        </div>
      )}

      {isDrawer && gs.phase === 'drawing' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/10 bg-white p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {['#18181b', '#6b7280', '#991b1b', '#ef4444', '#f97316', '#eab308', '#22c55e', '#15803d', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#92400e'].map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} className={`h-6 w-6 rounded-full border border-black/15 transition ${color === c ? 'scale-110 ring-2 ring-black ring-offset-2' : ''}`} style={{ backgroundColor: c }} aria-label={`Color ${c}`} />
            ))}
            <button
              type="button"
              onClick={() => { setColor('#ffffff'); setTool('brush'); }}
              className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] font-bold ${color === '#ffffff' && tool === 'brush' ? 'border-black bg-zinc-200' : 'border-black/15 bg-white text-zinc-600'}`}
              title="Eraser"
            >
              <Eraser size={11} />
            </button>
            <button
              type="button"
              onClick={() => setTool((t) => (t === 'fill' ? 'brush' : 'fill'))}
              className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] font-bold ${tool === 'fill' ? 'border-amber-600 bg-amber-300 text-[#18181b]' : 'border-black/15 bg-white text-zinc-600'}`}
              title="Paint Bucket Fill"
            >
              <PaintBucket size={11} /> Fill
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[[3, 'XS'], [6, 'S'], [12, 'M'], [22, 'L']].map(([s, label]) => (
              <button key={s} type="button" onClick={() => { setSize(s); setTool('brush'); }} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${size === s && tool === 'brush' ? 'bg-[#18181b] text-white' : 'bg-zinc-100 text-zinc-700'}`}>{label}</button>
            ))}
            <button type="button" onClick={() => send({ type: 'draw_undo' })} className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-200"><Undo2 size={12} /> Undo</button>
            <button type="button" onClick={() => send({ type: 'draw_skip' })} className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"><SkipForward size={12} /> Skip</button>
            <button type="button" onClick={() => send({ type: 'draw_clear' })} className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"><Trash2 size={12} /> Clear</button>
          </div>
        </div>
      ) : gs.phase === 'drawing' && !alreadyGuessed ? (
        <form onSubmit={sendGuess} className="flex gap-2">
          <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Type your guess fast…" className="h-11 min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-4 text-base sm:text-sm" />
          <button type="submit" className="rounded-xl bg-orange-500 px-5 text-sm font-bold text-white">Guess</button>
        </form>
      ) : alreadyGuessed ? (
        <div className="rounded-xl bg-emerald-50 px-4 py-2 text-center text-xs font-bold text-emerald-800">🎉 You guessed it! Waiting for others…</div>
      ) : null}
    </div>
  );
}

export function TttGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const board = gs.board || Array(9).fill(null);
  const nameOf = (id) => room.players.find((p) => p.id === id)?.name || 'Open slot';
  const myMark = pid === gs.xId ? 'X' : pid === gs.oId ? 'O' : null;
  const isMyTurn = !gs.winner && myMark && gs.turn === myMark;

  return (
    <div className="mx-auto max-w-sm space-y-4 text-center">
      <div className="flex justify-between gap-2 text-xs font-bold">
        <div className={`flex-1 rounded-xl border p-2.5 ${gs.turn === 'X' && !gs.winner ? 'border-orange-500 bg-orange-50' : 'border-black/10 bg-white'}`}>X · {nameOf(gs.xId)}</div>
        <div className={`flex-1 rounded-xl border p-2.5 ${gs.turn === 'O' && !gs.winner ? 'border-indigo-500 bg-indigo-50' : 'border-black/10 bg-white'}`}>O · {nameOf(gs.oId)}</div>
      </div>

      {(!gs.xId || !gs.oId) && !myMark && (
        <button type="button" onClick={() => send({ type: 'ttt_join' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Join Empty Seat</button>
      )}

      <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-[#e6e3dc] p-3">
        {board.map((v, i) => {
          const winCell = (gs.winLine || []).includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => { if (isMyTurn && !v) { sfx.move(); send({ type: 'ttt_move', idx: i }); } }}
              className={`font-display flex aspect-square items-center justify-center rounded-xl text-5xl font-bold transition ${winCell ? 'bg-emerald-500 text-white' : 'bg-white shadow-sm'} ${v === 'X' && !winCell ? 'text-orange-500' : v === 'O' && !winCell ? 'text-indigo-600' : ''}`}
            >
              {v || ''}
            </button>
          );
        })}
      </div>

      <div className="text-sm font-bold">
        {gs.winner === 'draw' ? 'It’s a draw!' : gs.winner ? `${gs.winner === 'X' ? nameOf(gs.xId) : nameOf(gs.oId)} wins! (+100)` : isMyTurn ? 'Your turn!' : `Waiting for ${gs.turn === 'X' ? nameOf(gs.xId) : nameOf(gs.oId)}…`}
      </div>
      {gs.winner && (
        <button type="button" onClick={() => send({ type: 'ttt_rematch' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Rematch (swap sides)</button>
      )}
    </div>
  );
}

export function ReactionGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myTime = gs.times?.[pid];
  const isFalse = (gs.falseStarts || []).includes(pid);
  const bg = gs.phase === 'go' ? 'bg-emerald-500 hover:bg-emerald-600' : gs.phase === 'fakeout' ? 'bg-amber-500' : gs.phase === 'waiting' ? 'bg-rose-500' : 'bg-[#18181b]';

  const entries = Object.entries(gs.times || {})
    .map(([id, ms]) => ({ name: room.players.find((p) => p.id === id)?.name || 'Player', ms }))
    .sort((a, b) => a.ms - b.ms);

  return (
    <div className="space-y-4">
      <button
        type="button"
        onPointerDown={(e) => { e.preventDefault(); if (gs.phase === 'waiting' || gs.phase === 'fakeout' || gs.phase === 'go') { sfx.drop(); send({ type: 'reaction_tap' }); } }}
        className={`flex h-64 w-full touch-none select-none flex-col items-center justify-center rounded-3xl text-center text-white shadow-lg transition active:scale-[0.99] ${bg}`}
      >
        <div className="text-xs font-bold uppercase tracking-[0.2em] opacity-80">Round {gs.round || 1}</div>
        <div className="font-display mt-2 text-4xl font-bold sm:text-5xl">
          {isFalse ? 'Too early! (-20)' : myTime ? `${myTime} ms!` : gs.phase === 'go' ? 'TAP NOW!' : gs.phase === 'fakeout' ? 'HOLD! NOT GREEN!' : gs.phase === 'waiting' ? 'Wait for Green…' : 'Round Complete'}
        </div>
      </button>

      {entries.length > 0 && (
        <div className="rounded-2xl border border-black/10 bg-white p-4 text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-bold uppercase text-zinc-500"><Trophy size={13} className="text-amber-500" /> Round Speed Board</div>
          <div className="divide-y divide-black/5">
            {entries.map((e, i) => (
              <div key={e.name + i} className="flex justify-between py-1.5">
                <span>#{i + 1} <strong>{e.name}</strong></span>
                <span className="font-mono-num font-bold text-emerald-700">{e.ms} ms</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-center">
        <button type="button" onClick={() => send({ type: 'reaction_next' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Next Round</button>
      </div>
    </div>
  );
}

export function TriviaGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myAns = gs.answers?.[pid];
  const answeredCount = Object.keys(gs.answers || {}).length;
  const [secsLeft, setSecsLeft] = useState(15);

  useEffect(() => {
    if (gs.phase !== 'question') return undefined;
    const base = gs.askedAt || Date.now();
    const id = setInterval(() => {
      setSecsLeft(Math.max(0, Math.ceil((base + 15000 - Date.now()) / 1000)));
    }, 250);
    return () => clearInterval(id);
  }, [gs.phase, gs.askedAt, gs.qNum]);

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-2xl bg-[#18181b] p-5 text-white">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-indigo-300">
          <span>Question {gs.qNum} / {gs.totalQ} {gs.doublePts && <span className="ml-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-[#18181b]">⚡ 2× PTS</span>}</span>
          <div className="flex items-center gap-2">
            <span>{answeredCount} answered</span>
            {gs.phase === 'question' && (
              <span className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-black ${secsLeft <= 5 ? 'bg-rose-600 text-white' : 'bg-white/15 text-amber-300'}`}>
                {secsLeft}s
              </span>
            )}
          </div>
        </div>
        {gs.phase === 'question' && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div className={`h-full rounded-full transition-all duration-200 ${secsLeft <= 5 ? 'bg-rose-500' : 'bg-indigo-400'}`} style={{ width: `${Math.min(100, (secsLeft / 15) * 100)}%` }} />
          </div>
        )}
        <h2 className="font-display pt-1 text-2xl font-bold leading-snug sm:text-3xl">{gs.q}</h2>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {(gs.opts || []).map((opt, idx) => {
          const isMine = myAns === idx;
          const isRight = gs.phase === 'reveal' && gs.correctIndex === idx;
          const isWrong = gs.phase === 'reveal' && isMine && !isRight;
          return (
            <button
              key={opt}
              type="button"
              disabled={gs.phase !== 'question' || myAns !== undefined}
              onClick={() => { sfx.move(); send({ type: 'trivia_answer', idx }); }}
              className={`rounded-2xl border-2 px-4 py-4 text-left text-sm font-bold transition ${
                isRight ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : isWrong ? 'border-rose-500 bg-rose-50 text-rose-900'
                    : isMine ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                      : 'border-black/10 bg-white text-zinc-900 hover:border-indigo-400'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="flex justify-center gap-2">
        {gs.phase === 'question' ? (
          <button type="button" onClick={() => send({ type: 'trivia_reveal' })} className="rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-semibold">Reveal Answer</button>
        ) : (
          <button type="button" onClick={() => send({ type: 'trivia_next' })} className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-bold text-white">Next Question</button>
        )}
      </div>
    </div>
  );
}

export function RpsGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const pickedIds = gs.pickedIds || [];
  const hasPicked = pickedIds.includes(pid) || Boolean(gs.picks?.[pid]);
  const ICONS = { rock: '🪨', paper: '📄', scissors: '✂️' };

  return (
    <div className="space-y-4 text-center">
      <div className="rounded-2xl bg-[#18181b] p-5 text-white">
        <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
          Round {gs.round || 1} {gs.doubleStakes && <span className="ml-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-[#18181b]">🔥 2× STAKES</span>}
        </div>
        <div className="font-display mt-1 text-3xl font-bold">
          {gs.phase === 'reveal' ? gs.lastResult : hasPicked ? 'Locked in! Waiting for others…' : 'Make your secret pick!'}
        </div>
      </div>

      {gs.phase === 'picking' && (
        <div className="grid grid-cols-3 gap-3">
          {['rock', 'paper', 'scissors'].map((c) => (
            <button key={c} type="button" disabled={hasPicked} onClick={() => { sfx.move(); send({ type: 'rps_pick', choice: c }); }} className="flex touch-manipulation flex-col items-center gap-1 rounded-2xl border-2 border-black/10 bg-white py-6 text-sm font-bold capitalize transition hover:border-amber-500 active:scale-95 disabled:opacity-50">
              <span className="text-4xl">{ICONS[c]}</span>
              {c}
            </button>
          ))}
        </div>
      )}

      {gs.phase === 'reveal' && gs.picks && (
        <div className="flex flex-wrap justify-center gap-3">
          {Object.entries(gs.picks).map(([id, choice]) => (
            <div key={id} className="rounded-2xl border border-black/10 bg-white px-5 py-3 text-xs">
              <div className="text-3xl">{ICONS[choice]}</div>
              <div className="mt-1 font-bold">{room.players.find((p) => p.id === id)?.name || 'Player'}</div>
            </div>
          ))}
        </div>
      )}

      {gs.phase === 'reveal' && (
        <button type="button" onClick={() => send({ type: 'rps_next' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Next Round</button>
      )}
    </div>
  );
}
