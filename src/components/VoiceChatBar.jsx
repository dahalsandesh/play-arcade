import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, HeadphoneOff, Mic, MicOff, PhoneOff, Radio, Volume2, VolumeX } from 'lucide-react';
import { sfx } from '../lib/sfx.js';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

// === Compact G.711 μ-law codec (8kHz mono telephone voice for universal NAT fallback) ===
function encodeMuLaw(floatSamples, inRate, outRate = 8000) {
  const ratio = inRate / outRate;
  const outLen = Math.max(1, Math.floor(floatSamples.length / ratio));
  const out = new Uint8Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = Math.min(floatSamples.length - 1, Math.floor(i * ratio));
    let s = Math.max(-1, Math.min(1, floatSamples[idx]));
    let pcm = Math.round(s * 32767);
    const sign = (pcm >> 8) & 0x80;
    if (sign !== 0) pcm = -pcm;
    if (pcm > 32635) pcm = 32635;
    pcm += 0x84;
    let exp = 7;
    for (let mask = 0x4000; (pcm & mask) === 0 && exp > 0; exp--, mask >>= 1);
    const mant = (pcm >> (exp + 3)) & 0x0f;
    out[i] = ~(sign | (exp << 4) | mant) & 0xff;
  }
  return out;
}

function decodeMuLaw(bytes) {
  const out = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    const u = ~bytes[i] & 0xff;
    const sign = u & 0x80;
    const exp = (u >> 4) & 0x07;
    const mant = u & 0x0f;
    let t = ((mant << 3) + 0x84) << exp;
    t -= 0x84;
    out[i] = (sign !== 0 ? -t : t) / 32768;
  }
  return out;
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Live Voice Talk with Hybrid P2P + Universal Relay Fallback:
 * 1. Primary: WebRTC P2P mesh (lowest latency, HD Opus, zero worker bandwidth).
 * 2. Fallback: Automatic G.711 μ-law WebSocket relay if NAT/firewall blocks WebRTC
 *    (common on mobile 4G CGNAT or symmetric Wi-Fi routers), so audio ALWAYS works!
 * 3. Handles browser autoplay policies visibly with a 1-tap "Enable Audio" button.
 */
export default function VoiceChatBar({ room, pid, send }) {
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [pttMode, setPttMode] = useState(false);
  const [pttHeld, setPttHeld] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [relayMode, setRelayMode] = useState(false);
  const [error, setError] = useState('');
  const [remotePeers, setRemotePeers] = useState([]); // [{ id, state, hasTrack }]

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> { pc, audioEl, iceQueue, makingOffer, hasTrack, fallbackTimer }
  const audioCtxRef = useRef(null);
  const playCtxRef = useRef(null);
  const playNextTimeRef = useRef(new Map()); // peerId -> next scheduled AudioContext time
  const processorRef = useRef(null);
  const relayBufferRef = useRef([]);
  const relayActiveRef = useRef(false);
  const vadTimerRef = useRef(null);
  const inVoiceRef = useRef(false);
  const mutedRef = useRef(false);
  const speakingRef = useRef(false);
  const deafenedRef = useRef(false);
  const sendRef = useRef(send);
  const roomRef = useRef(room);
  const leaveVoiceRef = useRef(null);

  inVoiceRef.current = inVoice;
  mutedRef.current = muted;
  deafenedRef.current = deafened;
  sendRef.current = send;
  roomRef.current = room;

  const ensurePlaybackCtx = useCallback(() => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!playCtxRef.current || playCtxRef.current.state === 'closed') {
        playCtxRef.current = new AC();
      }
      if (playCtxRef.current.state === 'suspended') {
        playCtxRef.current.resume().catch(() => setAudioBlocked(true));
      }
      return playCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const unlockAllAudio = useCallback(() => {
    setAudioBlocked(false);
    const ac = ensurePlaybackCtx();
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    for (const entry of peersRef.current.values()) {
      entry.audioEl.muted = deafenedRef.current;
      entry.audioEl.volume = 1.0;
      entry.audioEl.play().catch(() => setAudioBlocked(true));
    }
  }, [ensurePlaybackCtx]);

  const updatePeerList = useCallback(() => {
    setRemotePeers(
      [...peersRef.current.entries()].map(([id, entry]) => ({
        id,
        state: entry.pc?.connectionState || entry.pc?.iceConnectionState || 'new',
        hasTrack: Boolean(entry.hasTrack),
      }))
    );
  }, []);

  const enableRelayFallback = useCallback(() => {
    if (relayActiveRef.current) return;
    relayActiveRef.current = true;
    setRelayMode(true);
  }, []);

  const closePeer = useCallback((peerId) => {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
    try { entry.pc.close(); } catch { /* ignore */ }
    if (entry.audioEl) {
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    }
    peersRef.current.delete(peerId);
    playNextTimeRef.current.delete(peerId);
    updatePeerList();
  }, [updatePeerList]);

  const ensurePeer = useCallback((peerId) => {
    const existing = peersRef.current.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.setAttribute('playsinline', '');
    audioEl.setAttribute('webkit-playsinline', '');
    audioEl.volume = 1.0;
    audioEl.muted = deafenedRef.current;
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const entry = { pc, audioEl, iceQueue: [], makingOffer: false, hasTrack: false, fallbackTimer: null };
    peersRef.current.set(peerId, entry);

    // If WebRTC P2P cannot connect within 4.5s (common on strict mobile CGNAT),
    // automatically switch ON universal G.711 μ-law relay so voice is guaranteed audible!
    entry.fallbackTimer = setTimeout(() => {
      const st = pc.connectionState;
      const ist = pc.iceConnectionState;
      if (inVoiceRef.current && st !== 'connected' && ist !== 'connected' && ist !== 'completed') {
        enableRelayFallback();
      }
    }, 4500);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        const cand = ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate;
        sendRef.current({ type: 'rtc_ice', targetId: peerId, candidate: cand });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      entry.hasTrack = true;
      audioEl.srcObject = stream;
      audioEl.volume = 1.0;
      audioEl.muted = deafenedRef.current;
      const p = audioEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => setAudioBlocked(true));
      }
      updatePeerList();
    };

    const onState = () => {
      updatePeerList();
      const st = pc.connectionState;
      const ist = pc.iceConnectionState;
      if (st === 'connected' || ist === 'connected' || ist === 'completed') {
        if (entry.fallbackTimer) { clearTimeout(entry.fallbackTimer); entry.fallbackTimer = null; }
        // Make sure audio element starts playing cleanly once connected
        if (audioEl.srcObject && audioEl.paused && !deafenedRef.current) {
          audioEl.play().catch(() => setAudioBlocked(true));
        }
      } else if (st === 'failed' || ist === 'failed') {
        enableRelayFallback();
        try { pc.restartIce?.(); } catch { /* ignore */ }
      } else if (st === 'closed') {
        closePeer(peerId);
      }
    };
    pc.onconnectionstatechange = onState;
    pc.oniceconnectionstatechange = onState;

    updatePeerList();
    return entry;
  }, [closePeer, updatePeerList, enableRelayFallback]);

  const createAndSendOffer = useCallback(async (peerId) => {
    if (!inVoiceRef.current || peerId === pid) return;
    const entry = ensurePeer(peerId);
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
      if (entry.pc.signalingState !== 'stable') return;
      await entry.pc.setLocalDescription(offer);
      sendRef.current({
        type: 'rtc_offer',
        targetId: peerId,
        sdp: { type: entry.pc.localDescription.type, sdp: entry.pc.localDescription.sdp },
      });
    } catch {
      enableRelayFallback();
    } finally {
      entry.makingOffer = false;
    }
  }, [ensurePeer, pid, enableRelayFallback]);

  const applyEffectiveMute = useCallback((isMuted) => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !isMuted;
      });
    }
    mutedRef.current = isMuted;
    setMuted(isMuted);
    if (inVoiceRef.current) {
      sendRef.current({ type: 'voice_state', inVoice: true, muted: isMuted, speaking: !isMuted && speakingRef.current });
    }
  }, []);

  const leaveVoice = useCallback(() => {
    if (vadTimerRef.current) { clearInterval(vadTimerRef.current); vadTimerRef.current = null; }
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch { /* ignore */ }
      processorRef.current = null;
    }
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    for (const id of [...peersRef.current.keys()]) closePeer(id);
    const wasIn = inVoiceRef.current;
    inVoiceRef.current = false;
    speakingRef.current = false;
    relayActiveRef.current = false;
    relayBufferRef.current = [];
    setInVoice(false);
    setSpeaking(false);
    setMuted(false);
    setPttHeld(false);
    setRelayMode(false);
    setAudioBlocked(false);
    if (wasIn) {
      sendRef.current({ type: 'voice_state', inVoice: false, muted: false, speaking: false, justLeft: true });
    }
  }, [closePeer]);

  const joinVoice = async () => {
    setError('');
    setAudioBlocked(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Voice chat requires HTTPS and a modern browser.');
      return;
    }
    // Unlock playback AudioContext right inside the user click gesture!
    ensurePlaybackCtx();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;
      inVoiceRef.current = true;
      setInVoice(true);
      const startMuted = pttMode;
      stream.getAudioTracks().forEach((t) => { t.enabled = !startMuted; });
      setMuted(startMuted);
      mutedRef.current = startMuted;
      sfx.pop();

      // Web Audio speaking detection (VAD) + silent-by-default μ-law relay capture pipeline
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          const ac = new AC();
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          const src = ac.createMediaStreamSource(stream);
          const analyser = ac.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);

          // Capture raw PCM only when relayActiveRef is true & user is speaking
          const proc = ac.createScriptProcessor(4096, 1, 1);
          const gainZero = ac.createGain();
          gainZero.gain.value = 0; // Prevent local microphone echo!
          src.connect(proc);
          proc.connect(gainZero);
          gainZero.connect(ac.destination);

          let sampleCount = 0;
          const sendChunkSamples = Math.floor(ac.sampleRate * 0.22); // ~220ms chunks
          proc.onaudioprocess = (ev) => {
            if (!relayActiveRef.current || !inVoiceRef.current || mutedRef.current || !speakingRef.current) {
              relayBufferRef.current = [];
              sampleCount = 0;
              return;
            }
            const ch = ev.inputBuffer.getChannelData(0);
            relayBufferRef.current.push(new Float32Array(ch));
            sampleCount += ch.length;
            if (sampleCount >= sendChunkSamples) {
              const merged = new Float32Array(sampleCount);
              let off = 0;
              for (const b of relayBufferRef.current) { merged.set(b, off); off += b.length; }
              relayBufferRef.current = [];
              sampleCount = 0;
              const mu = encodeMuLaw(merged, ac.sampleRate, 8000);
              sendRef.current({ type: 'voice_audio', sr: 8000, d: bytesToBase64(mu) });
            }
          };

          audioCtxRef.current = ac;
          processorRef.current = proc;
          const data = new Uint8Array(analyser.frequencyBinCount);
          vadTimerRef.current = setInterval(() => {
            if (!inVoiceRef.current || mutedRef.current) {
              if (speakingRef.current) {
                speakingRef.current = false;
                setSpeaking(false);
                sendRef.current({ type: 'voice_state', inVoice: true, muted: mutedRef.current, speaking: false });
              }
              return;
            }
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length;
            const nowSpeaking = avg > 14;
            if (nowSpeaking !== speakingRef.current) {
              speakingRef.current = nowSpeaking;
              setSpeaking(nowSpeaking);
              sendRef.current({ type: 'voice_state', inVoice: true, muted: mutedRef.current, speaking: nowSpeaking });
            }
          }, 160);
        }
      } catch { /* VAD optional */ }

      sendRef.current({ type: 'voice_state', inVoice: true, muted: startMuted, speaking: false, justJoined: true });

      // Connect to anyone already marked in voice (using fresh roomRef!)
      const activeVoicePeers = (roomRef.current?.players || []).filter((p) => p.connected && p.inVoice && p.id !== pid);
      for (const peer of activeVoicePeers) {
        if (pid > peer.id) await createAndSendOffer(peer.id);
      }
    } catch (err) {
      setError(err?.name === 'NotAllowedError'
        ? 'Mic permission denied — allow microphone in browser settings.'
        : 'Could not start microphone.');
    }
  };

  // Wire WebRTC signaling + universal fallback audio events
  useEffect(() => {
    const onJoin = async (e) => {
      const peerId = e.detail?.pid;
      if (!inVoiceRef.current || !peerId || peerId === pid) return;
      // Tell newcomer we are actively in voice (prevents missed handshakes)
      sendRef.current({ type: 'voice_present', targetId: peerId });
      if (pid > peerId) await createAndSendOffer(peerId);
    };

    const onPresent = async (e) => {
      const peerId = e.detail?.fromId;
      if (!inVoiceRef.current || !peerId || peerId === pid) return;
      if (pid > peerId) await createAndSendOffer(peerId);
    };

    const onLeave = (e) => {
      const peerId = e.detail?.pid;
      if (peerId) closePeer(peerId);
    };

    const onOffer = async (e) => {
      if (!inVoiceRef.current) return;
      const { fromId, sdp } = e.detail || {};
      if (!fromId || !sdp) return;
      const entry = ensurePeer(fromId);
      const polite = pid < fromId;
      const offerCollision = entry.makingOffer || entry.pc.signalingState !== 'stable';
      if (offerCollision && !polite) return;
      try {
        if (offerCollision) {
          await Promise.all([
            entry.pc.setLocalDescription({ type: 'rollback' }),
            entry.pc.setRemoteDescription(new RTCSessionDescription(sdp)),
          ]);
        } else {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        }
        while (entry.iceQueue.length) {
          await entry.pc.addIceCandidate(entry.iceQueue.shift()).catch(() => {});
        }
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        sendRef.current({
          type: 'rtc_answer',
          targetId: fromId,
          sdp: { type: entry.pc.localDescription.type, sdp: entry.pc.localDescription.sdp },
        });
      } catch {
        enableRelayFallback();
      }
    };

    const onAnswer = async (e) => {
      if (!inVoiceRef.current) return;
      const { fromId, sdp } = e.detail || {};
      const entry = peersRef.current.get(fromId);
      if (!entry || !sdp) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        while (entry.iceQueue.length) {
          await entry.pc.addIceCandidate(entry.iceQueue.shift()).catch(() => {});
        }
      } catch { /* ignore */ }
    };

    const onIce = async (e) => {
      if (!inVoiceRef.current) return;
      const { fromId, candidate } = e.detail || {};
      if (!fromId || !candidate) return;
      const entry = ensurePeer(fromId);
      try {
        if (entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } else {
          entry.iceQueue.push(new RTCIceCandidate(candidate));
        }
      } catch { /* ignore */ }
    };

    // Play incoming G.711 μ-law fallback audio when peer is in relay mode
    const onRelayAudio = (e) => {
      if (!inVoiceRef.current || deafenedRef.current) return;
      const { fromId, d, sr = 8000 } = e.detail || {};
      if (!fromId || fromId === pid || !d) return;
      // Only play relay if WebRTC isn't already actively connected to this peer (avoids double voice!)
      const peerEntry = peersRef.current.get(fromId);
      if (peerEntry?.pc?.connectionState === 'connected' && peerEntry?.hasTrack) return;
      try {
        const ac = ensurePlaybackCtx();
        if (!ac || ac.state === 'suspended') {
          setAudioBlocked(true);
          return;
        }
        const floats = decodeMuLaw(base64ToBytes(d));
        const buf = ac.createBuffer(1, floats.length, sr);
        buf.copyToChannel(floats, 0);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const gain = ac.createGain();
        gain.gain.value = 1.4; // crisp voice loudness boost
        src.connect(gain);
        gain.connect(ac.destination);
        const now = ac.currentTime;
        const prev = playNextTimeRef.current.get(fromId) || now;
        const startAt = prev < now ? now + 0.02 : prev;
        src.start(startAt);
        playNextTimeRef.current.set(fromId, startAt + buf.duration);
        if (!relayActiveRef.current) enableRelayFallback();
      } catch { /* ignore */ }
    };

    window.addEventListener('arcade:voice_join', onJoin);
    window.addEventListener('arcade:voice_present', onPresent);
    window.addEventListener('arcade:voice_leave', onLeave);
    window.addEventListener('arcade:voice_audio', onRelayAudio);
    window.addEventListener('arcade:rtc_offer', onOffer);
    window.addEventListener('arcade:rtc_answer', onAnswer);
    window.addEventListener('arcade:rtc_ice', onIce);
    return () => {
      window.removeEventListener('arcade:voice_join', onJoin);
      window.removeEventListener('arcade:voice_present', onPresent);
      window.removeEventListener('arcade:voice_leave', onLeave);
      window.removeEventListener('arcade:voice_audio', onRelayAudio);
      window.removeEventListener('arcade:rtc_offer', onOffer);
      window.removeEventListener('arcade:rtc_answer', onAnswer);
      window.removeEventListener('arcade:rtc_ice', onIce);
    };
  }, [pid, ensurePeer, closePeer, createAndSendOffer, ensurePlaybackCtx, enableRelayFallback]);

  // Sync deafen state to all remote audio elements
  useEffect(() => {
    for (const entry of peersRef.current.values()) {
      entry.audioEl.muted = deafened;
    }
  }, [deafened]);

  // Clean up ONLY on actual unmount
  leaveVoiceRef.current = leaveVoice;
  useEffect(() => () => { leaveVoiceRef.current?.(); }, []);

  const toggleDeafen = () => setDeafened((d) => !d);

  const togglePttMode = () => {
    const next = !pttMode;
    setPttMode(next);
    if (inVoice) {
      applyEffectiveMute(next);
      setPttHeld(false);
    }
  };

  const voicePlayers = (room?.players || []).filter((p) => p.connected && p.inVoice);
  const liveCount = remotePeers.filter((p) => p.state === 'connected').length;

  return (
    <div className="rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ${inVoice ? 'bg-emerald-500 anim-voice-pulse' : voicePlayers.length ? 'bg-emerald-400' : 'bg-zinc-300'}`} />
          <span className="text-xs font-bold text-[#18181b]">
            {inVoice
              ? `Live Voice (${voicePlayers.length})${relayMode ? ' · Relay' : liveCount > 0 ? ' · HD' : ''}`
              : voicePlayers.length
                ? `${voicePlayers.length} in Voice — tap to join`
                : 'Live Voice Talk'}
          </span>
          {voicePlayers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {voicePlayers.map((vp) => (
                <span
                  key={vp.id}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                    vp.speaking
                      ? 'bg-emerald-500 text-white anim-voice-pulse'
                      : vp.muted
                        ? 'bg-zinc-100 text-zinc-500'
                        : 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <span>{vp.avatar}</span>
                  <span className="max-w-[70px] truncate">{vp.id === pid ? 'You' : vp.name}</span>
                  {vp.muted ? <MicOff size={9} /> : vp.speaking ? <Volume2 size={9} /> : null}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!inVoice ? (
            <button
              type="button"
              onClick={joinVoice}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95"
            >
              <Mic size={12} /> Join Voice
            </button>
          ) : (
            <>
              {!relayMode && (
                <button
                  type="button"
                  onClick={enableRelayFallback}
                  title="Switch to universal relay if you cannot hear others"
                  className="rounded-full border border-black/12 bg-zinc-50 px-2.5 py-1.5 text-[10px] font-bold text-zinc-600 hover:bg-amber-50 hover:text-amber-800"
                >
                  Fix Audio
                </button>
              )}

              <button
                type="button"
                onClick={togglePttMode}
                title="Toggle Push-to-Talk mode"
                className={`rounded-full px-2.5 py-1.5 text-[10px] font-bold transition ${pttMode ? 'bg-amber-400 text-[#18181b]' : 'border border-black/12 bg-zinc-50 text-zinc-600'}`}
              >
                {pttMode ? 'PTT ON' : 'PTT'}
              </button>

              {pttMode ? (
                <button
                  type="button"
                  onPointerDown={(e) => { e.preventDefault(); setPttHeld(true); applyEffectiveMute(false); }}
                  onPointerUp={() => { setPttHeld(false); applyEffectiveMute(true); }}
                  onPointerLeave={() => { if (pttHeld) { setPttHeld(false); applyEffectiveMute(true); } }}
                  onPointerCancel={() => { setPttHeld(false); applyEffectiveMute(true); }}
                  className={`inline-flex touch-none select-none items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                    pttHeld ? 'bg-emerald-500 text-white anim-voice-pulse' : 'bg-[#18181b] text-white'
                  }`}
                >
                  <Radio size={12} /> {pttHeld ? 'Talking…' : 'Hold to Talk'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => applyEffectiveMute(!muted)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    muted ? 'bg-rose-100 text-rose-700' : speaking ? 'bg-emerald-500 text-white anim-voice-pulse' : 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {muted ? <MicOff size={12} /> : <Mic size={12} />}
                  {muted ? 'Muted' : 'Mic On'}
                </button>
              )}

              <button
                type="button"
                onClick={toggleDeafen}
                aria-label={deafened ? 'Undeafen' : 'Deafen'}
                title={deafened ? 'Unmute others' : 'Mute others'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${deafened ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-black/12 bg-zinc-50 text-zinc-700'}`}
              >
                {deafened ? <HeadphoneOff size={13} /> : <Headphones size={13} />}
              </button>

              <button
                type="button"
                onClick={leaveVoice}
                aria-label="Leave Voice"
                className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
              >
                <PhoneOff size={12} /> Leave
              </button>
            </>
          )}
        </div>
      </div>

      {inVoice && audioBlocked && (
        <button
          type="button"
          onClick={unlockAllAudio}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-[#18181b] shadow-sm active:scale-[0.98]"
        >
          <VolumeX size={14} /> Browser paused sound — Tap to Enable Voice Audio!
        </button>
      )}
      {inVoice && relayMode && (
        <div className="mt-1.5 text-[10px] font-semibold text-emerald-700">
          Relay audio active (bypassed strict NAT/firewall — voice is live through room relay).
        </div>
      )}
      {inVoice && !relayMode && remotePeers.length > 0 && liveCount === 0 && (
        <div className="mt-1.5 text-[10px] font-semibold text-amber-700">
          Connecting audio P2P… auto-switching to Relay mode in a few seconds if blocked.
        </div>
      )}
      {error && (
        <div className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">{error}</div>
      )}
    </div>
  );
}
