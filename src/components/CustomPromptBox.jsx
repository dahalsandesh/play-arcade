import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { sfx } from '../lib/sfx.js';

const storageKey = (game) => `play_arcade_custom_${game}_v1`;

function loadSaved(game) {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(game)) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeSaved(game, list) {
  try {
    localStorage.setItem(storageKey(game), JSON.stringify(list.slice(0, 25)));
  } catch { /* ignore */ }
}

/**
 * Compact mobile-first drawer allowing players to create, save, edit, or delete
 * their own custom prompts inside question/text party & couple games.
 */
export default function CustomPromptBox({ game, mode = 'single', placeholder = 'Write your own question…', send }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [saved, setSaved] = useState(() => loadSaved(game));
  const [toast, setToast] = useState('');

  useEffect(() => {
    setSaved(loadSaved(game));
  }, [game]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 1800);
  };

  const pushPrompt = (payload, playNow = true) => {
    send({ type: 'custom_prompt', game, ...payload, playNow });
    sfx.move();
    flash(playNow ? 'Loaded right now!' : 'Queued next!');
  };

  const submit = (e, playNow = true) => {
    e.preventDefault();
    if (mode === 'pair') {
      const ca = a.trim().slice(0, 75);
      const cb = b.trim().slice(0, 75);
      if (!ca || !cb) return;
      const next = [{ id: Date.now(), a: ca, b: cb }, ...saved];
      setSaved(next); writeSaved(game, next);
      pushPrompt({ a: ca, b: cb }, playNow);
      setA(''); setB('');
    } else {
      const ct = text.trim().slice(0, 95);
      if (!ct) return;
      const next = [{ id: Date.now(), text: ct }, ...saved];
      setSaved(next); writeSaved(game, next);
      pushPrompt({ text: ct }, playNow);
      setText('');
    }
    if (playNow) setOpen(false);
  };

  const remove = (id) => {
    const next = saved.filter((x) => x.id !== id);
    setSaved(next); writeSaved(game, next);
  };

  const editItem = (item) => {
    if (mode === 'pair') { setA(item.a); setB(item.b); }
    else setText(item.text);
    remove(item.id);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-3 py-1.5 text-[11px] font-bold text-zinc-700 hover:bg-zinc-50"
        >
          {open ? <X size={12} /> : <Plus size={12} />}
          {open ? 'Close Custom' : 'Add Own Question'}
          {saved.length > 0 && !open && (
            <span className="font-mono-num rounded-full bg-zinc-100 px-1.5 text-[10px] text-zinc-600">{saved.length}</span>
          )}
        </button>
        {toast && <span className="text-[11px] font-bold text-emerald-700">✓ {toast}</span>}
      </div>

      {open && (
        <div className="space-y-3 rounded-2xl border border-black/10 bg-white p-3.5 shadow-sm">
          <form onSubmit={(e) => submit(e, true)} className="space-y-2">
            {mode === 'pair' ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <input value={a} onChange={(e) => setA(e.target.value)} maxLength={75} placeholder="Option A…" className="h-10 rounded-xl border border-black/15 px-3 text-base sm:text-xs" />
                <input value={b} onChange={(e) => setB(e.target.value)} maxLength={75} placeholder="Option B…" className="h-10 rounded-xl border border-black/15 px-3 text-base sm:text-xs" />
              </div>
            ) : (
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={95} placeholder={placeholder} className="h-10 w-full rounded-xl border border-black/15 px-3 text-base sm:text-xs" />
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={mode === 'pair' ? (!a.trim() || !b.trim()) : !text.trim()} className="rounded-xl bg-[#18181b] px-4 py-2 text-xs font-bold text-white disabled:opacity-40">
                Play Now
              </button>
              <button
                type="button"
                disabled={mode === 'pair' ? (!a.trim() || !b.trim()) : !text.trim()}
                onClick={(e) => submit(e, false)}
                className="rounded-xl border border-black/15 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-700 disabled:opacity-40"
              >
                Queue Next
              </button>
            </div>
          </form>

          {saved.length > 0 && (
            <div className="space-y-1.5 border-t border-black/5 pt-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Your Saved Prompts</div>
              <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                {saved.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => pushPrompt(mode === 'pair' ? { a: item.a, b: item.b } : { text: item.text }, true)}
                      className="min-w-0 flex-1 truncate text-left font-semibold text-zinc-800 hover:text-orange-600"
                    >
                      {mode === 'pair' ? `${item.a} vs ${item.b}` : item.text}
                    </button>
                    <button type="button" onClick={() => editItem(item)} aria-label="Edit" className="text-zinc-400 hover:text-zinc-700"><Pencil size={12} /></button>
                    <button type="button" onClick={() => remove(item.id)} aria-label="Delete" className="text-zinc-400 hover:text-rose-600"><Trash2 size={12} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
