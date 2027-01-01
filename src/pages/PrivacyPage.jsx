import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPage() {
  useEffect(() => {
    document.title = 'Privacy — Play Arcade';
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-black/10 bg-white p-6 text-sm leading-relaxed text-zinc-700 shadow-sm sm:p-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#18181b]">Privacy</h1>
        <p className="mt-1 text-xs text-zinc-400">Last updated: January 2027</p>
      </div>
      <p>
        Play Arcade requires no account, email, or sign-up. Your chosen display name, avatar, saved high scores, and custom game prompts are stored only in your browser&apos;s local storage.
      </p>
      <p>
        Multiplayer rooms run in temporary memory to sync live games and optional peer-to-peer WebRTC voice audio. Room chat messages and voice audio are not recorded or permanently stored.
      </p>
      <p>
        To keep games fast and understand which titles people enjoy most, we record minimal anonymous aggregate counts (such as game launch counts, room joins, and general device category — mobile or desktop). No advertising cookies, cross-site trackers, or personal profiles are used.
      </p>
      <div className="pt-2">
        <Link to="/" className="text-xs font-bold text-orange-600 hover:underline">← Back to Play Arcade</Link>
      </div>
    </div>
  );
}
