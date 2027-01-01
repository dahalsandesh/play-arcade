import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, HeadphoneOff, Mic, MicOff, PhoneOff, Radio, Volume2 } from 'lucide-react';
import { sfx } from '../lib/sfx.js';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

/**
 * Zero-cost Live Voice Talk (WebRTC Mesh) signaled over the room's existing WebSocket.
 * Handles polite-peer tie-breaking, ICE candidate buffering, live speaking detection,
 * mute, push-to-talk, and deafen controls cleanly on mobile & desktop browsers.
 */
export default function VoiceChatBar({ room, pid, send }) {
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [pttMode, setPttMode] = useState(false);
  const [pttHeld, setPttHeld] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const [remotePeers, setRemotePeers] = useState([]); // [{ id, state }]

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> { pc, audioEl, iceQueue: [] }
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const vadTimerRef = useRef(null);
  const inVoiceRef = useRef(false);
  const mutedRef = useRef(false);
  const speakingRef = useRef(false);
  const deafenedRef = useRef(false);
  const sendRef = useRef(send);
  const leaveVoiceRef = useRef(null);

  inVoiceRef.current = inVoice;
  mutedRef.current = muted;
  deafenedRef.current = deafened;
  sendRef.current = send;

  const updatePeerList = useCallback(() => {
    setRemotePeers(
      [...peersRef.current.entries()].map(([id, entry]) => ({
        id,
        state: entry.pc?.connectionState || 'new',
      }))
    );
  }, []);

  const closePeer = useCallback((peerId) => {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    try { entry.pc.close(); } catch { /* ignore */ }
    if (entry.audioEl) {
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    }
    peersRef.current.delete(peerId);
    updatePeerList();
  }, [updatePeerList]);

  const ensurePeer = useCallback((peerId) => {
    const existing = peersRef.current.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.muted = deafenedRef.current;
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const entry = { pc, audioEl, iceQueue: [], makingOffer: false };
    peersRef.current.set(peerId, entry);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        send({ type: 'rtc_ice', targetId: peerId, candidate: ev.candidate });
      }
    };

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (stream) {
        audioEl.srcObject = stream;
        audioEl.play().catch(() => {});
      }
    };

    pc.onconnectionstatechange = () => {
      updatePeerList();
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        if (pc.connectionState === 'closed') closePeer(peerId);
      }
    };

    updatePeerList();
    return entry;
  }, [send, closePeer, updatePeerList]);

  const createAndSendOffer = useCallback(async (peerId) => {
    if (!inVoiceRef.current || peerId === pid) return;
    const entry = ensurePeer(peerId);
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
      if (entry.pc.signalingState !== 'stable') return;
      await entry.pc.setLocalDescription(offer);
      send({ type: 'rtc_offer', targetId: peerId, sdp: entry.pc.localDescription });
    } catch { /* ignore */ } finally {
      entry.makingOffer = false;
    }
  }, [ensurePeer, pid, send]);

  const applyEffectiveMute = useCallback((isMuted) => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !isMuted;
      });
    }
    mutedRef.current = isMuted;
    setMuted(isMuted);
    if (inVoiceRef.current) {
      send({ type: 'voice_state', inVoice: true, muted: isMuted, speaking: !isMuted && speakingRef.current });
    }
  }, [send]);

  const leaveVoice = useCallback(() => {
    if (vadTimerRef.current) { clearInterval(vadTimerRef.current); vadTimerRef.current = null; }
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    for (const id of [...peersRef.current.keys()]) closePeer(id);
    const wasIn = inVoiceRef.current;
    inVoiceRef.current = false;
    speakingRef.current = false;
    setInVoice(false);
    setSpeaking(false);
    setMuted(false);
    setPttHeld(false);
    if (wasIn) {
      send({ type: 'voice_state', inVoice: false, muted: false, speaking: false, justLeft: true });
    }
  }, [closePeer, send]);

  const joinVoice = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Voice chat requires HTTPS and a modern browser.');
      return;
    }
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

      // Web Audio speaking indicator (VAD)
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          const ac = new AC();
          const src = ac.createMediaStreamSource(stream);
          const analyser = ac.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          audioCtxRef.current = ac;
          analyserRef.current = analyser;
          const data = new Uint8Array(analyser.frequencyBinCount);
          vadTimerRef.current = setInterval(() => {
            if (!inVoiceRef.current || mutedRef.current) {
              if (speakingRef.current) {
                speakingRef.current = false;
                setSpeaking(false);
                send({ type: 'voice_state', inVoice: true, muted: mutedRef.current, speaking: false });
              }
              return;
            }
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length;
            const nowSpeaking = avg > 16;
            if (nowSpeaking !== speakingRef.current) {
              speakingRef.current = nowSpeaking;
              setSpeaking(nowSpeaking);
              send({ type: 'voice_state', inVoice: true, muted: mutedRef.current, speaking: nowSpeaking });
            }
          }, 180);
        }
      } catch { /* VAD optional */ }

      send({ type: 'voice_state', inVoice: true, muted: startMuted, speaking: false, justJoined: true });

      // Initiate offers to peers already in voice
      const activeVoicePeers = (room?.players || []).filter((p) => p.connected && p.inVoice && p.id !== pid);
      for (const peer of activeVoicePeers) {
        if (pid > peer.id) {
          await createAndSendOffer(peer.id);
        }
      }
    } catch (err) {
      setError(err?.name === 'NotAllowedError'
        ? 'Mic permission denied — allow microphone in browser settings.'
        : 'Could not start microphone.');
    }
  };

  // Wire WebRTC signaling events dispatched by RoomPage
  useEffect(() => {
    const onJoin = async (e) => {
      const peerId = e.detail?.pid;
      if (!inVoiceRef.current || !peerId || peerId === pid) return;
      // Deterministic tie-breaker to prevent offer glare
      if (pid > peerId) {
        await createAndSendOffer(peerId);
      }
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
        await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        while (entry.iceQueue.length) {
          await entry.pc.addIceCandidate(entry.iceQueue.shift()).catch(() => {});
        }
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        send({ type: 'rtc_answer', targetId: fromId, sdp: entry.pc.localDescription });
      } catch { /* ignore */ }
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

    window.addEventListener('arcade:voice_join', onJoin);
    window.addEventListener('arcade:voice_leave', onLeave);
    window.addEventListener('arcade:rtc_offer', onOffer);
    window.addEventListener('arcade:rtc_answer', onAnswer);
    window.addEventListener('arcade:rtc_ice', onIce);
    return () => {
      window.removeEventListener('arcade:voice_join', onJoin);
      window.removeEventListener('arcade:voice_leave', onLeave);
      window.removeEventListener('arcade:rtc_offer', onOffer);
      window.removeEventListener('arcade:rtc_answer', onAnswer);
      window.removeEventListener('arcade:rtc_ice', onIce);
    };
  }, [pid, send, ensurePeer, closePeer, createAndSendOffer]);

  // Sync deafen state to all remote audio elements
  useEffect(() => {
    for (const entry of peersRef.current.values()) {
      entry.audioEl.muted = deafened;
    }
  }, [deafened]);

  // Clean up ONLY on actual unmount
  leaveVoiceRef.current = leaveVoice;
  useEffect(() => () => { leaveVoiceRef.current?.(); }, []);

  const toggleDeafen = () => {
    setDeafened((d) => !d);
  };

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
            {inVoice ? `Live Voice (${voicePlayers.length} on mic)` : voicePlayers.length ? `${voicePlayers.length} in Voice — tap to join` : 'Live Voice Talk'}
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

      {inVoice && remotePeers.length > 0 && liveCount === 0 && (
        <div className="mt-1.5 text-[10px] font-semibold text-amber-700">
          Connecting audio peer-to-peer… (works best on Wi-Fi/standard mobile data)
        </div>
      )}
      {error && (
        <div className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">{error}</div>
      )}
    </div>
  );
}
