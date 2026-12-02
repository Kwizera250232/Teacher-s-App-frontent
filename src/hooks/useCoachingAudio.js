import { useRef, useState, useEffect, useCallback } from 'react';
import { api } from '../api';

/**
 * WebRTC audio hook for Live Coaching.
 * Mesh networking with polling-based signaling.
 *
 * Audio routing:
 * - Remote audio plays through AudioContext → GainNode → ctx.destination
 *   This follows the system output device (headphones when plugged in).
 * - The Audio element is kept muted as fallback only.
 * - Volume is controlled via GainNode, not audioEl.volume.
 * - Local mic uses echoCancellation + noiseSuppression + autoGainControl.
 */
export function useCoachingAudio({ classId, sessionId, token, user, canSpeak, participants, isTeacher }) {
  const [micOn, setMicOn] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [connected, setConnected] = useState(false);
  const [peerCount, setPeerCount] = useState(0);
  const [speakingLevel, setSpeakingLevel] = useState(0);
  const [remoteSpeaking, setRemoteSpeaking] = useState({});
  // True when remote audio arrived but the browser is blocking playback
  // (autoplay policy) — UI should show a "tap to hear" button.
  const [needsTap, setNeedsTap] = useState(false);
  const [micError, setMicError] = useState("");

  const localStreamRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [localVideo, setLocalVideo] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // userId → MediaStream (for video tiles)
  const peersRef = useRef({});
  const signalLastIdRef = useRef(0);
  const micOnRef = useRef(false);
  const canSpeakRef = useRef(canSpeak);
  const isTeacherRef = useRef(isTeacher);
  const volumeRef = useRef(volume);
  const audioEnabledRef = useRef(audioEnabled);
  const participantsRef = useRef(participants);
  const analyserRef = useRef(null);
  const animFrameRef = useRef(null);
  const lastLevelUpdateRef = useRef(0);
  const remoteLevelsRef = useRef({});
  const lastRemoteUpdateRef = useRef(0);

  useEffect(() => { micOnRef.current = micOn; }, [micOn]);
  useEffect(() => { canSpeakRef.current = canSpeak; }, [canSpeak]);
  useEffect(() => { isTeacherRef.current = isTeacher; }, [isTeacher]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { audioEnabledRef.current = audioEnabled; }, [audioEnabled]);
  useEffect(() => { participantsRef.current = participants; }, [participants]);

  // ── Apply volume to all peers (GainNode + fallback audioEl) ──
  const applyVolumeToAll = useCallback((vol) => {
    Object.values(peersRef.current).forEach(peer => {
      if (peer.gainNode) {
        try {
          peer.gainNode.gain.setValueAtTime(vol, peer.audioCtx.currentTime);
        } catch (e) {
          peer.gainNode.gain.value = vol;
        }
      }
      if (peer.audioEl) peer.audioEl.volume = vol;
    });
  }, []);

  // ── Apply mute to all peers ──
  const applyMuteToAll = useCallback((muted) => {
    Object.values(peersRef.current).forEach(peer => {
      if (peer.gainNode) {
        try {
          peer.gainNode.gain.setValueAtTime(muted ? 0 : volumeRef.current, peer.audioCtx.currentTime);
        } catch (e) {
          peer.gainNode.gain.value = muted ? 0 : volumeRef.current;
        }
      }
      if (peer.audioEl) peer.audioEl.muted = muted;
    });
  }, []);

  // ── Local mic audio level detection (throttled) ──
  const startLevelDetection = useCallback(() => {
    if (!localStreamRef.current) return;
    try {
      if (analyserRef.current) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const source = ctx.createMediaStreamSource(localStreamRef.current);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 255;
        const now = performance.now();
        if (now - lastLevelUpdateRef.current > 100) {
          lastLevelUpdateRef.current = now;
          setSpeakingLevel(avg);
        }
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      console.error('[audio] level detection error:', e);
    }
  }, []);

  const stopLevelDetection = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (analyserRef.current) {
      try { analyserRef.current.context.close(); } catch (e) {}
      analyserRef.current = null;
    }
    setSpeakingLevel(0);
  }, []);

  // ── Create and send an offer ──
  const createOffer = useCallback(async (peer) => {
    if (peer.makingOffer) {
      // Never drop a needed renegotiation — queue it and run it right after.
      // Without this, mic tracks added during an in-flight offer were silently
      // never sent (the "teacher can't hear some students" bug).
      peer.needsReoffer = true;
      return;
    }
    try {
      peer.makingOffer = true;
      console.log('[audio] Creating offer to', peer.userId);
      const offer = await peer.pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await peer.pc.setLocalDescription(offer);
      await api.post(
        `/classes/${classId}/coaching-sessions/${sessionId}/signal`,
        { to_user_id: peer.userId, signal_type: 'offer', signal_data: JSON.stringify(offer) },
        token
      );
    } catch (e) {
      console.error('[audio] offer error:', e);
    } finally {
      peer.makingOffer = false;
      if (peer.needsReoffer) {
        peer.needsReoffer = false;
        createOffer(peer).catch(() => {});
      }
    }
  }, [classId, sessionId, token]);

  // ── Create a peer connection ──
  const createPeer = useCallback((otherUserId) => {
    if (peersRef.current[otherUserId]) return peersRef.current[otherUserId];
    console.log('[audio] Creating peer connection to', otherUserId);

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:93.127.186.217:3478' },
        {
          urls: 'turn:93.127.186.217:3478',
          username: 'umunsi',
          credential: 'umunsi2024',
        },
        {
          urls: 'turn:93.127.186.217:3478?transport=tcp',
          username: 'umunsi',
          credential: 'umunsi2024',
        },
      ],
    });

    // Audio element as fallback — muted because we play through AudioContext
    const audioEl = new Audio();
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', '');
    audioEl.volume = volumeRef.current;
    audioEl.muted = true; // always muted — AudioContext handles playback

    const peer = {
      pc,
      audioEl,
      userId: otherUserId,
      hasLocalTracks: false,
      makingOffer: false,
      iceBuffer: [],
      remoteDescSet: false,
      levelFrame: null,
      analyser: null,
      audioCtx: null,
      gainNode: null,
    };

    // Renegotiate automatically when local tracks are added/removed —
    // this is what actually delivers a mic started after the initial offer.
    pc.onnegotiationneeded = () => {
      createOffer(peer).catch(() => {});
    };

    pc.ontrack = (e) => {
      console.log('[audio] Got remote', e.track.kind, 'track from', otherUserId);
      // Combine ALL remote tracks (audio + video) into one stream per peer.
      // CRITICAL: mic audio and camera video arrive as SEPARATE streams — using
      // e.streams[0] directly meant the camera stream overwrote the audio stream
      // and everyone went silent when a camera opened.
      if (!peer.combined) peer.combined = new MediaStream();
      if (!peer.combined.getTracks().includes(e.track)) peer.combined.addTrack(e.track);
      audioEl.srcObject = peer.combined;
      peer.remoteStream = peer.combined;

      if (e.track.kind === 'video') {
        setRemoteStreams(prev => ({ ...prev, [otherUserId]: peer.combined }));
        e.track.onended = () => {
          setRemoteStreams(prev => { const n = { ...prev }; delete n[otherUserId]; return n; });
        };
      }
      setConnected(true);

      // Route audio through AudioContext → GainNode → destination.
      // Only do this once per peer, and only when an AUDIO track is present —
      // creating it from a video-only stream produced silence forever.
      if (e.track.kind !== 'audio' || peer.audioCtx) return;
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        // Resume if suspended (browser autoplay policy) — flag UI if a tap is needed
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
          setNeedsTap(true);
        }
        const source = ctx.createMediaStreamSource(peer.combined);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const gainNode = ctx.createGain();
        gainNode.gain.value = audioEnabledRef.current ? volumeRef.current : 0;

        // Audio graph: source → analyser → gainNode → destination
        source.connect(analyser);
        analyser.connect(gainNode);
        gainNode.connect(ctx.destination);

        peer.audioCtx = ctx;
        peer.gainNode = gainNode;
        peer.analyser = analyser;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!peer.analyser) return;
          peer.analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length / 255;
          remoteLevelsRef.current[otherUserId] = avg;
          const now = performance.now();
          if (now - lastRemoteUpdateRef.current > 150) {
            lastRemoteUpdateRef.current = now;
            setRemoteSpeaking({ ...remoteLevelsRef.current });
          }
          peer.levelFrame = requestAnimationFrame(tick);
        };
        tick();
      } catch (err) {
        console.warn('[audio] AudioContext routing failed, falling back to Audio element:', err);
        // Fallback: play through Audio element directly
        audioEl.muted = !audioEnabledRef.current;
        audioEl.play().catch(playErr => console.warn('[audio] fallback play error:', playErr));
      }
    };

    pc.onremovetrack = (e) => {
      if (e.track.kind === 'video') {
        setRemoteStreams(prev => { const n = { ...prev }; delete n[otherUserId]; return n; });
      }
    };

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        api.post(
          `/classes/${classId}/coaching-sessions/${sessionId}/signal`,
          { to_user_id: otherUserId, signal_type: 'ice', signal_data: JSON.stringify(e.candidate) },
          token
        ).catch(() => {});
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('[audio] ICE state:', pc.iceConnectionState, 'with', otherUserId);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setConnected(true);
      }
      // Reconnect automatically when the network drops (e.g. switching
      // Wi‑Fi ↔ mobile data or a sleeping phone) instead of staying silent.
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        try { pc.restartIce(); } catch (e) {}
        const myId = Number(user.id);
        if (pc.iceConnectionState === 'failed' && myId > Number(otherUserId)) {
          setTimeout(() => { createOffer(peer).catch(() => {}); }, 1000);
        }
      }
    };

    pc.onconnectionstatechange = () => {
      console.log('[audio] Connection state:', pc.connectionState, 'with', otherUserId);
      if (pc.connectionState === 'connected') setConnected(true);
    };

    // Add local tracks if mic is on
    if (localStreamRef.current && micOnRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current);
      });
      peer.hasLocalTracks = true;
    }

    // Attach camera track if video is already on (e.g. new peer joins later)
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getVideoTracks().forEach(track => {
        pc.addTrack(track, cameraStreamRef.current);
      });
    }

    peersRef.current[otherUserId] = peer;
    setPeerCount(Object.keys(peersRef.current).length);
    return peer;
  }, [classId, sessionId, token, user.id, createOffer]);

  // ── Flush buffered ICE candidates ──
  const flushIceBuffer = useCallback(async (peer) => {
    if (peer.iceBuffer.length > 0 && peer.remoteDescSet) {
      for (const candidate of peer.iceBuffer) {
        try {
          await peer.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
          console.warn('[audio] buffered ICE error:', e);
        }
      }
      peer.iceBuffer = [];
    }
  }, []);

  // ── Handle incoming signal ──
  const handleSignal = useCallback(async (sig) => {
    const fromId = sig.from_user_id;
    if (fromId === user.id) return;

    let peer = peersRef.current[fromId];
    const data = JSON.parse(sig.signal_data);

    if (sig.signal_type === 'offer') {
      if (!peer) peer = createPeer(fromId);
      console.log('[audio] Got offer from', fromId);
      try {
        // Glare resolution (both sides offered at once): the polite peer —
        // the one with the smaller user id — rolls back its own offer and
        // answers; the impolite peer ignores the incoming offer.
        const polite = Number(user.id) < Number(fromId);
        const collision = peer.makingOffer || peer.pc.signalingState !== 'stable';
        if (collision && !polite) {
          console.warn('[audio] glare: ignoring colliding offer from', fromId);
          return;
        }
        if (collision && polite) {
          try { await peer.pc.setLocalDescription({ type: 'rollback' }); } catch (e) {}
        }
        await peer.pc.setRemoteDescription(new RTCSessionDescription(data));
        peer.remoteDescSet = true;
        await flushIceBuffer(peer);
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        await api.post(
          `/classes/${classId}/coaching-sessions/${sessionId}/signal`,
          { to_user_id: fromId, signal_type: 'answer', signal_data: JSON.stringify(answer) },
          token
        );
        setConnected(true);
      } catch (e) {
        console.error('[audio] offer handling error:', e);
      }
    } else if (sig.signal_type === 'answer') {
      if (!peer) peer = createPeer(fromId);
      console.log('[audio] Got answer from', fromId);
      try {
        await peer.pc.setRemoteDescription(new RTCSessionDescription(data));
        peer.remoteDescSet = true;
        await flushIceBuffer(peer);
        setConnected(true);
      } catch (e) {
        console.error('[audio] answer handling error:', e);
      }
    } else if (sig.signal_type === 'ice') {
      if (!peer) peer = createPeer(fromId);
      try {
        if (peer.remoteDescSet) {
          await peer.pc.addIceCandidate(new RTCIceCandidate(data));
        } else {
          peer.iceBuffer.push(data);
        }
      } catch (e) {
        console.warn('[audio] ICE error:', e);
      }
    }
  }, [classId, sessionId, token, user, createPeer, flushIceBuffer]);

  // ── Start mic ──
  const startMic = useCallback(async () => {
    if (!canSpeakRef.current && !isTeacherRef.current) {
      console.warn('[audio] No speak permission to use mic');
      return false;
    }
    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => { t.enabled = true; });
        setMicOn(true);
        micOnRef.current = true;
        if (!analyserRef.current) startLevelDetection();
        return true;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });
      localStreamRef.current = stream;
      setMicOn(true);
      micOnRef.current = true;
      startLevelDetection();

      // Add tracks to ALL existing peer connections — onnegotiationneeded
      // renegotiates automatically, plus an explicit re-offer as a safety net.
      const peerList = Object.values(peersRef.current);
      for (const peer of peerList) {
        if (!peer.hasLocalTracks) {
          stream.getTracks().forEach(track => {
            peer.pc.addTrack(track, stream);
          });
          peer.hasLocalTracks = true;
        }
        createOffer(peer);
      }
      return true;
    } catch (e) {
      console.error('[audio] mic error:', e);
      setMicError(
        e.name === 'NotAllowedError' ? 'Mic blocked — tap 🔇 then allow microphone access'
        : e.name === 'NotFoundError' ? 'No microphone found on this device'
        : 'Mic could not open — check that no other app is using it'
      );
      return false;
    }
  }, [startLevelDetection, user.id, createOffer]);

  const stopMic = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => { t.enabled = false; });
    }
    setMicOn(false);
    micOnRef.current = false;
    stopLevelDetection();
  }, [stopLevelDetection]);

  const toggleMic = useCallback(() => {
    if (micOnRef.current) stopMic();
    else startMic();
  }, [startMic, stopMic]);

  // ── Camera: optional live video (same getUserMedia approach as Mfasha) ──
  const toggleCamera = useCallback(async () => {
    if (cameraStreamRef.current) {
      // Turn off — remove track from all peers, then stop
      const stream = cameraStreamRef.current;
      for (const peer of Object.values(peersRef.current)) {
        peer.pc.getSenders()
          .filter(s => stream.getVideoTracks().includes(s.track))
          .forEach(s => { try { peer.pc.removeTrack(s); } catch (e) {} });
      }
      stream.getTracks().forEach(t => t.stop());
      cameraStreamRef.current = null;
      setCameraOn(false);
      setLocalVideo(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraOn(true);
      setLocalVideo(stream);
      for (const peer of Object.values(peersRef.current)) {
        stream.getVideoTracks().forEach(track => {
          try { peer.pc.addTrack(track, stream); } catch (e) {}
        });
      }
      // addTrack triggers onnegotiationneeded → offer goes out automatically
    } catch (e) {
      console.error('[video] camera error:', e);
      setCameraOn(false);
      setLocalVideo(null);
    }
  }, []);

  const changeVolume = useCallback((vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolume(clamped);
    volumeRef.current = clamped;
    applyVolumeToAll(clamped);
  }, [applyVolumeToAll]);

  const toggleAudio = useCallback(() => {
    setAudioEnabled(prev => {
      const next = !prev;
      audioEnabledRef.current = next;
      applyMuteToAll(!next);
      return next;
    });
  }, [applyMuteToAll]);

  // ── Manually resume all suspended AudioContexts (called by "tap to hear") ──
  const resumeAudio = useCallback(async () => {
    const peers = Object.values(peersRef.current);
    await Promise.all(peers.map(peer =>
      (peer.audioCtx && peer.audioCtx.state === 'suspended')
        ? peer.audioCtx.resume().catch(() => {})
        : null
    ));
    setNeedsTap(peers.some(peer => peer.audioCtx && peer.audioCtx.state === 'suspended'));
  }, []);

  // ── Poll for signals ──
  useEffect(() => {
    if (!sessionId || !token) return;
    let active = true;
    const pollSignals = async () => {
      if (!active) return;
      try {
        const signals = await api.get(
          `/classes/${classId}/coaching-sessions/${sessionId}/signal?since=${signalLastIdRef.current}`,
          token
        );
        if (signals && signals.length > 0) {
          for (const sig of signals) {
            if (sig.id > signalLastIdRef.current) signalLastIdRef.current = sig.id;
            await handleSignal(sig);
          }
        }
      } catch (e) { /* silent */ }
    };
    pollSignals();
    const interval = setInterval(pollSignals, 1000);
    return () => { active = false; clearInterval(interval); };
  }, [classId, sessionId, token, handleSignal]);

  // ── Create peer connections to ALL participants ──
  // The teacher always initiates (independent of user-id order — this is
  // what makes students reliably hear the teacher). Between two students
  // the higher id initiates, so exactly one side offers.
  useEffect(() => {
    if (!participants || participants.length === 0) return;
    const myId = Number(user.id);
    participants.forEach(p => {
      const pid = String(p.student_id || p.id);
      if (Number(pid) === myId) return;
      if (!peersRef.current[pid]) {
        const peer = createPeer(pid);
        if (isTeacherRef.current || myId > Number(pid)) {
          createOffer(peer);
        }
      }
    });
  }, [participants, user.id, createPeer, createOffer]);

  // ── When speak permission is granted, renegotiate ──
  useEffect(() => {
    if (canSpeak && micOnRef.current) {
      Object.values(peersRef.current).forEach(peer => {
        createOffer(peer);
      });
    }
  }, [canSpeak, createOffer, user.id]);

  // ── Auto-start mic — teacher and students enter with an open mic.
  // Everyone can self-mute with the mic button; hearing is never affected.
  useEffect(() => {
    if ((isTeacher || canSpeak) && !micOnRef.current && !localStreamRef.current) {
      startMic().then(ok => {
        if (!ok) console.log('[audio] Mic auto-start deferred');
      }).catch(() => {});
    }
  }, [isTeacher, canSpeak, startMic]);

  // ── When speak permission is revoked, stop mic ──
  useEffect(() => {
    if (!canSpeak && !isTeacherRef.current && micOnRef.current) {
      stopMic();
    }
  }, [canSpeak, stopMic]);

  // ── Resume audio playback AND activate mic on first user gesture ──
  // Mobile browsers keep AudioContext suspended AND may defer mic capture
  // until the user interacts — the first tap anywhere turns the mic on so
  // students don't have to find the 🎙 button before the teacher hears them.
  useEffect(() => {
    let micTried = false;
    const resumeAll = () => {
      Object.values(peersRef.current).forEach(peer => {
        if (peer.audioCtx && peer.audioCtx.state === 'suspended') {
          peer.audioCtx.resume().catch(() => {});
        }
      });
      setNeedsTap(Object.values(peersRef.current).some(
        peer => peer.audioCtx && peer.audioCtx.state === 'suspended'
      ));
      if (!micTried && !micOnRef.current && (canSpeakRef.current || isTeacherRef.current)) {
        micTried = true;
        startMic().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resumeAll);
    window.addEventListener('touchstart', resumeAll);
    window.addEventListener('keydown', resumeAll);
    return () => {
      window.removeEventListener('pointerdown', resumeAll);
      window.removeEventListener('touchstart', resumeAll);
      window.removeEventListener('keydown', resumeAll);
    };
  }, []);

  // ── Handle device changes (headphone plug/unplug) ──
  // When headphones are plugged in, resume all AudioContexts so audio
  // routes to the new output device automatically.
  useEffect(() => {
    const handleDeviceChange = () => {
      console.log('[audio] Audio device changed (headphone plug/unplug)');
      Object.values(peersRef.current).forEach(peer => {
        if (peer.audioCtx && peer.audioCtx.state === 'suspended') {
          peer.audioCtx.resume().catch(() => {});
        }
      });
    };
    if (navigator.mediaDevices) {
      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
      };
    }
  }, []);

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      stopLevelDetection();
      Object.values(peersRef.current).forEach(peer => {
        if (peer.levelFrame) cancelAnimationFrame(peer.levelFrame);
        if (peer.audioCtx) {
          try { peer.audioCtx.close(); } catch (e) {}
        }
        try { peer.pc.close(); } catch (e) {}
        if (peer.audioEl) peer.audioEl.srcObject = null;
      });
      peersRef.current = {};
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach(t => t.stop());
        cameraStreamRef.current = null;
      }
    };
  }, [stopLevelDetection]);

  return {
    micOn, volume, audioEnabled, connected, peerCount,
    speakingLevel, remoteSpeaking, needsTap, micError,
    cameraOn, localVideo, remoteStreams, toggleCamera,
    toggleMic, changeVolume, toggleAudio, startMic, stopMic, resumeAudio,
  };
}
