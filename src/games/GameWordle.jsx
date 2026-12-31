import React, { useCallback, useEffect, useState } from 'react';
import { Check, Delete, RotateCcw, Share2 } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const WORDS = [
  'APPLE', 'BRAIN', 'CHAIR', 'CLOUD', 'CRAFT', 'DANCE', 'DEBUG', 'DREAM', 'DRIVE', 'EARTH',
  'EMAIL', 'FLASH', 'FRAME', 'FRESH', 'GAMES', 'GLIDE', 'GRAPH', 'GREEN', 'HEART', 'HOUSE',
  'INPUT', 'LAYER', 'LIGHT', 'LOGIC', 'MAGIC', 'METAL', 'MODEL', 'MONEY', 'MOUNT', 'MUSIC',
  'NIGHT', 'NODES', 'OCEAN', 'PANEL', 'PAPER', 'PARTY', 'PHONE', 'PIXEL', 'PLANT', 'POWER',
  'PRIZE', 'QUERY', 'QUICK', 'REACT', 'RESET', 'RIVER', 'ROUTE', 'SCALE', 'SCORE', 'SHARE',
  'SHIFT', 'SHINE', 'SMART', 'SMILE', 'SNAKE', 'SOUND', 'SPACE', 'SPARK', 'STACK', 'STAGE',
  'STATE', 'STONE', 'STORE', 'STORM', 'STYLE', 'SWIFT', 'TABLE', 'TIMER', 'TOKEN', 'TRACK',
  'TRAIN', 'TREND', 'TRUST', 'VALUE', 'WATCH', 'WATER', 'WORLD', 'WRITE',
];

const KB = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const EPOCH_DAY = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
const todayNum = () => Math.max(1, Math.floor(Date.now() / 86400000) - EPOCH_DAY + 1);
const dailyWord = () => WORDS[(todayNum() * 37) % WORDS.length];
const pickWord = () => WORDS[Math.floor(Math.random() * WORDS.length)];

function scoreGuess(guess, target) {
  const res = Array(5).fill('miss');
  const rem = target.split('');
  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) { res[i] = 'hit'; rem[i] = null; }
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] === 'hit') continue;
    const j = rem.indexOf(guess[i]);
    if (j !== -1) { res[i] = 'near'; rem[j] = null; }
  }
  return res;
}

export default function GameWordle() {
  const [mode, setMode] = useState('daily'); // daily | practice
  const [target, setTarget] = useState(dailyWord);
  const [guesses, setGuesses] = useState([]);
  const [curr, setCurr] = useState('');
  const [status, setStatus] = useState('playing'); // playing | won | lost
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(() => getBest('wordle_streak'));
  const [msg, setMsg] = useState('');
  const [shared, setShared] = useState(false);

  useEffect(() => { document.title = 'Wordle Lite — Play Arcade'; }, []);

  const reset = (nextMode = mode) => {
    setMode(nextMode);
    setTarget(nextMode === 'daily' ? dailyWord() : pickWord());
    setGuesses([]);
    setCurr('');
    setStatus('playing');
    setMsg('');
    setShared(false);
  };

  const shareResult = async () => {
    const grid = guesses.map((g) => g.res.map((r) => (r === 'hit' ? '🟩' : r === 'near' ? '🟨' : '⬛')).join('')).join('\n');
    const score = status === 'won' ? `${guesses.length}/6` : 'X/6';
    const label = mode === 'daily' ? `Wordle Daily #${todayNum()}` : 'Wordle Practice';
    try {
      await navigator.clipboard.writeText(`${label} ${score}\n\n${grid}\n\nhttps://play.dahalsandesh.com.np/wordle`);
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } catch { /* ignore */ }
  };

  const submit = useCallback(() => {
    if (status !== 'playing') return;
    if (curr.length !== 5) { setMsg('Need 5 letters'); return; }
    const res = scoreGuess(curr, target);
    const next = [...guesses, { word: curr, res }];
    setGuesses(next);
    setCurr('');
    setMsg('');
    if (curr === target) {
      setStatus('won');
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak(setBest('wordle_streak', ns));
      sfx.win();
    } else if (next.length >= 6) {
      setStatus('lost');
      setStreak(0);
      sfx.over();
    } else {
      sfx.move();
    }
  }, [curr, guesses, status, streak, target]);

  const tapKey = useCallback((k) => {
    if (status !== 'playing') return;
    if (k === 'ENTER') submit();
    else if (k === 'BACK') setCurr((c) => c.slice(0, -1));
    else if (/^[A-Z]$/.test(k) && curr.length < 5) setCurr((c) => c + k);
  }, [curr.length, status, submit]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (e.key === 'Enter') { e.preventDefault(); tapKey('ENTER'); }
      else if (e.key === 'Backspace') tapKey('BACK');
      else if (/^[a-zA-Z]$/.test(e.key)) tapKey(e.key.toUpperCase());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tapKey]);

  const keyColors = {};
  guesses.forEach((g) => {
    g.word.split('').forEach((ch, i) => {
      const rank = { hit: 3, near: 2, miss: 1 };
      if (!keyColors[ch] || rank[g.res[i]] > rank[keyColors[ch]]) keyColors[ch] = g.res[i];
    });
  });

  const tileCls = (s) =>
    s === 'hit' ? 'bg-emerald-500 text-white border-emerald-500'
      : s === 'near' ? 'bg-amber-400 text-zinc-950 border-amber-400'
        : s === 'miss' ? 'bg-zinc-600 text-white border-zinc-600'
          : 'bg-white text-zinc-900 border-black/15';

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Wordle Lite</h1>
          <p className="text-xs text-zinc-500">Guess the 5-letter word in 6 tries</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-3.5 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> New</button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex gap-1">
          {[['daily', `Daily #${todayNum()}`], ['practice', 'Unlimited']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => reset(k)} className={`rounded-full px-3 py-1 font-bold ${mode === k ? 'bg-[#18181b] text-white' : 'border border-black/10 bg-white text-zinc-700'}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1.5 font-mono-num">
          <span className="rounded-full border border-black/10 bg-white px-2.5 py-1 font-bold">🔥 {streak}</span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800">Best {bestStreak}</span>
        </div>
      </div>

      <div className="space-y-1.5">
        {Array.from({ length: 6 }).map((_, r) => {
          const g = guesses[r];
          const isCurr = r === guesses.length && status === 'playing';
          return (
            <div key={r} className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 5 }).map((__, c) => {
                const ch = g ? g.word[c] : isCurr ? curr[c] || '' : '';
                const st = g ? g.res[c] : '';
                return (
                  <div key={c} className={`font-display flex aspect-square items-center justify-center rounded-xl border-2 text-2xl font-bold ${tileCls(st)}`}>
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {(msg || status !== 'playing') && (
        <div className={`space-y-2 rounded-xl px-4 py-2.5 text-center text-xs font-bold ${status === 'won' ? 'bg-emerald-100 text-emerald-900' : status === 'lost' ? 'bg-rose-100 text-rose-900' : 'bg-zinc-200 text-zinc-800'}`}>
          <div>{status === 'won' ? `Solved! It was ${target}.` : status === 'lost' ? `Out of tries — word was ${target}.` : msg}</div>
          {status !== 'playing' && (
            <button type="button" onClick={shareResult} className="inline-flex items-center gap-1 rounded-full bg-[#18181b] px-3.5 py-1 text-[11px] font-bold text-white">
              {shared ? <Check size={12} className="text-emerald-400" /> : <Share2 size={12} />}
              {shared ? 'Copied Grid!' : 'Share Emoji Grid'}
            </button>
          )}
        </div>
      )}

      <div className="space-y-1.5 pt-1">
        {KB.map((row, rIdx) => (
          <div key={row} className="flex justify-center gap-1">
            {rIdx === 2 && (
              <button type="button" onClick={() => tapKey('ENTER')} className="h-11 rounded-lg bg-[#18181b] px-2.5 text-[11px] font-bold text-white">GO</button>
            )}
            {row.split('').map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => tapKey(ch)}
                className={`h-11 min-w-[28px] flex-1 rounded-lg text-xs font-bold transition active:scale-95 ${
                  keyColors[ch] === 'hit' ? 'bg-emerald-500 text-white'
                    : keyColors[ch] === 'near' ? 'bg-amber-400 text-zinc-950'
                      : keyColors[ch] === 'miss' ? 'bg-zinc-500 text-white'
                        : 'bg-white border border-black/10 text-zinc-800'
                }`}
              >
                {ch}
              </button>
            ))}
            {rIdx === 2 && (
              <button type="button" onClick={() => tapKey('BACK')} className="flex h-11 items-center justify-center rounded-lg bg-zinc-200 px-2.5 text-zinc-800" aria-label="Backspace">
                <Delete size={15} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
