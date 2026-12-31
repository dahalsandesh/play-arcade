const PROFILE_KEY = 'play_arcade_profile_v1';
export const API_WS_BASE = 'wss://play-arcade-api.dahalsandesh55.workers.dev';
export const AVATARS = ['😀', '🦊', '🐼', '🚀', '☕', '🎯', '🦁', '⚡', '🐙', '🎲', '🐧', '🔥'];

export function getProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    if (raw && raw.id && raw.name) return raw;
  } catch { /* ignore */ }
  const created = {
    id: (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `p-${Date.now()}-${Math.random()}`),
    name: '',
    avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
  };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(created)); } catch { /* ignore */ }
  return created;
}

export function saveProfile(patch) {
  const next = { ...getProfile(), ...patch };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent('arcade:profile', { detail: next })); } catch { /* ignore */ }
  return next;
}

export function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
