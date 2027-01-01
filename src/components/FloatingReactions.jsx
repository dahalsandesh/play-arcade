import React from 'react';

/**
 * Full-viewport floating emoji reaction layer + sweet partner nudge banner.
 * Pointer-events-none so gameplay stays 100% responsive underneath.
 */
export default function FloatingReactions({ bursts = [], nudge = null }) {
  return (
    <>
      {/* Targeted Partner Nudge Banner */}
      {nudge && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2">
          <div className="anim-pop flex items-center gap-2 rounded-full border-2 border-pink-400 bg-[#18181b]/95 px-5 py-2.5 text-xs font-black text-white shadow-2xl backdrop-blur">
            <span className="text-lg anim-heartbeat">{nudge.emoji}</span>
            <span>{nudge.text}</span>
          </div>
        </div>
      )}

      {/* Floating Physics-Style Emoji Bursts */}
      {bursts.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
          {bursts.map((b) => (
            <div
              key={b.id}
              className="anim-float-react absolute bottom-12 flex flex-col items-center"
              style={{
                left: `${b.x}%`,
                '--sway': `${b.sway}px`,
              }}
            >
              <span className="text-4xl drop-shadow-lg sm:text-5xl">{b.emoji}</span>
              <span className="mt-0.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                {b.avatar ? `${b.avatar} ` : ''}{b.name}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
