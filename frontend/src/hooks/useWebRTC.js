import { useState, useEffect, useRef, useCallback } from 'react';
import {
  getLocalStream, createPeerConnection, addLocalStream,
  createOffer, handleOffer, handleAnswer, addIceCandidate,
  toggleAudio, toggleVideo, cleanup,
} from '../services/webrtc';
import { sendWebRTCSignal, subscribeWebRTC } from '../services/ws';

export default function useWebRTC({ currentUserId, targetUserId, tripId }) {
  const [callState, setCallState]       = useState('idle');
  const [callType, setCallType]         = useState('voice');
  const [isMuted, setIsMuted]           = useState(false);
  const [isVideoOff, setIsVideoOff]     = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [incomingCall, setIncomingCall] = useState(null);

  const localVideoRef  = useRef(null);
  const remoteVideoRef = useRef(null);
  const timerRef       = useRef(null);
  const wsSubRef       = useRef(null);

  // Dùng ref để tránh stale closure
  const targetUserIdRef = useRef(targetUserId);
  const tripIdRef       = useRef(tripId);
  const callStateRef    = useRef('idle');

  useEffect(() => { targetUserIdRef.current = targetUserId; }, [targetUserId]);
  useEffect(() => { tripIdRef.current = tripId; }, [tripId]);

  // ── Helpers gán stream vào video element ──────────────────────────────────
  // Dùng callback ref pattern: gán ngay khi DOM element mount
  // Tránh race condition: stream sẵn sàng trước khi ref được assign
  const pendingLocalStream  = useRef(null);
  const pendingRemoteStream = useRef(null);

  const setLocalVideoRef = useCallback((el) => {
    localVideoRef.current = el;
    if (el && pendingLocalStream.current) {
      el.srcObject = pendingLocalStream.current;
      pendingLocalStream.current = null;
    }
  }, []);

  const setRemoteVideoRef = useCallback((el) => {
    remoteVideoRef.current = el;
    if (el && pendingRemoteStream.current) {
      el.srcObject = pendingRemoteStream.current;
      pendingRemoteStream.current = null;
    }
  }, []);

  // Helper gán stream — nếu ref chưa mount thì lưu vào pending
  const attachLocalStream = useCallback((stream) => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    } else {
      pendingLocalStream.current = stream;
    }
  }, []);

  const attachRemoteStream = useCallback((stream) => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
    } else {
      pendingRemoteStream.current = stream;
    }
  }, []);

  // ── Cleanup nội bộ ────────────────────────────────────────────────────────
  const cleanupCall = useCallback(() => {
    cleanup();
    clearInterval(timerRef.current);
    pendingLocalStream.current  = null;
    pendingRemoteStream.current = null;
    callStateRef.current = 'idle';
    setCallState('idle');
    setCallDuration(0);
    setIsMuted(false);
    setIsVideoOff(false);
    setIncomingCall(null);
    window.__pendingOffer = null;
  }, []);

  // ── Timer ─────────────────────────────────────────────────────────────────
  const startTimer = useCallback(() => {
    setCallDuration(0);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCallDuration(d => d + 1);
    }, 1000);
  }, []);

  // ── Xử lý signal từ WS ───────────────────────────────────────────────────
  const handleSignalRef = useRef(null);
  handleSignalRef.current = async (signal) => {
    console.log('📡 WebRTC signal:', signal.type);

    switch (signal.type) {
      case 'CALL_OFFER':
        if (callStateRef.current !== 'idle') {
          sendWebRTCSignal({
            type: 'CALL_BUSY', tripId: signal.tripId,
            fromUserId: currentUserId, targetUserId: signal.fromUserId,
          });
          return;
        }
        window.__pendingOffer = signal.sdp;
        setCallType(signal.callType ?? 'voice');
        setIncomingCall({ callerId: signal.fromUserId, callType: signal.callType });
        callStateRef.current = 'receiving';
        setCallState('receiving');
        break;

      case 'CALL_ANSWER':
        await handleAnswer(signal.sdp);
        callStateRef.current = 'connected';
        setCallState('connected');
        startTimer();
        break;

      case 'ICE_CANDIDATE':
        if (signal.candidate) await addIceCandidate(signal.candidate);
        break;

      case 'CALL_REJECT':
        cleanupCall();
        alert('📵 Đối phương đã từ chối cuộc gọi');
        break;

      case 'CALL_HANGUP':
        cleanupCall();
        break;

      case 'CALL_BUSY':
        cleanupCall();
        alert('📵 Đối phương đang bận');
        break;

      default:
        break;
    }
  };

  // ── Subscribe WebRTC một lần ──────────────────────────────────────────────
  useEffect(() => {
    if (!currentUserId) return;
    const stableHandler = (signal) => handleSignalRef.current(signal);
    const timer = setTimeout(() => {
      wsSubRef.current = subscribeWebRTC(currentUserId, stableHandler);
    }, 500);
    return () => {
      clearTimeout(timer);
      wsSubRef.current?.unsubscribe();
      cleanupCall();
    };
  }, [currentUserId]);

  // ── Gọi đi ───────────────────────────────────────────────────────────────
  const startCall = useCallback(async (type = 'voice') => {
    const tuid = targetUserIdRef.current;
    const tid  = tripIdRef.current;
    if (!tuid) { alert('Chưa có thông tin đối phương'); return; }
    if (callStateRef.current !== 'idle') return;

    // Set state trước để CallPanel mount và tạo ref
    callStateRef.current = 'calling';
    setCallType(type);
    setCallState('calling');  // ← mount CallPanel ngay, ref sẵn sàng

    // Delay nhỏ để React render CallPanel và gán ref trước khi gán stream
    await new Promise(r => setTimeout(r, 50));

    try {
      const stream = await getLocalStream(type);
      attachLocalStream(stream);  // ← dùng helper thay vì gán trực tiếp

      createPeerConnection(
        (candidate) => sendWebRTCSignal({
          type: 'ICE_CANDIDATE', tripId: tid,
          fromUserId: currentUserId, targetUserId: tuid, candidate,
        }),
        (remoteStream) => attachRemoteStream(remoteStream),
        (state) => {
          if (state === 'disconnected' || state === 'failed') cleanupCall();
        }
      );

      addLocalStream(stream);
      const offer = await createOffer();
      sendWebRTCSignal({
        type: 'CALL_OFFER', tripId: tid,
        fromUserId: currentUserId, targetUserId: tuid,
        callType: type, sdp: offer,
      });

    } catch (err) {
      console.error('startCall error:', err);
      cleanupCall();
      if (err.name === 'NotAllowedError') {
        alert('⚠️ Cần cấp quyền Microphone' + (type === 'video' ? ' và Camera' : ''));
      }
    }
  }, [currentUserId, cleanupCall, attachLocalStream, attachRemoteStream]);

  // ── Nghe máy ─────────────────────────────────────────────────────────────
  const answerCall = useCallback(async () => {
    const ic  = incomingCall;
    const tid = tripIdRef.current;
    if (!ic) return;

    // Set connected trước để CallPanel mount video elements
    callStateRef.current = 'connected';
    setCallState('connected');

    await new Promise(r => setTimeout(r, 50));

    try {
      const stream = await getLocalStream(callType);
      attachLocalStream(stream);

      createPeerConnection(
        (candidate) => sendWebRTCSignal({
          type: 'ICE_CANDIDATE', tripId: tid,
          fromUserId: currentUserId, targetUserId: ic.callerId, candidate,
        }),
        (remoteStream) => attachRemoteStream(remoteStream),
        (state) => {
          if (state === 'disconnected' || state === 'failed') cleanupCall();
        }
      );

      addLocalStream(stream);
      const answer = await handleOffer(window.__pendingOffer);
      window.__pendingOffer = null;

      sendWebRTCSignal({
        type: 'CALL_ANSWER', tripId: tid,
        fromUserId: currentUserId, targetUserId: ic.callerId, sdp: answer,
      });

      setIncomingCall(null);
      startTimer();

    } catch (err) {
      console.error('answerCall error:', err);
      rejectCall();
    }
  }, [currentUserId, callType, incomingCall, cleanupCall,
      startTimer, attachLocalStream, attachRemoteStream]);

  // ── Từ chối ───────────────────────────────────────────────────────────────
  const rejectCall = useCallback(() => {
    const ic  = incomingCall;
    const tid = tripIdRef.current;
    if (!ic) return;
    sendWebRTCSignal({
      type: 'CALL_REJECT', tripId: tid,
      fromUserId: currentUserId, targetUserId: ic.callerId,
    });
    cleanupCall();
  }, [currentUserId, incomingCall, cleanupCall]);

  // ── Kết thúc ─────────────────────────────────────────────────────────────
  const endCall = useCallback(() => {
    const tuid = targetUserIdRef.current;
    const tid  = tripIdRef.current;
    if (tuid) {
      sendWebRTCSignal({
        type: 'CALL_HANGUP', tripId: tid,
        fromUserId: currentUserId, targetUserId: tuid,
      });
    }
    cleanupCall();
  }, [currentUserId, cleanupCall]);

  // ── Toggle mic / cam ──────────────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      toggleAudio(prev);
      return !prev;
    });
  }, []);

  const toggleCam = useCallback(() => {
    setIsVideoOff(prev => {
      toggleVideo(prev);
      return !prev;
    });
  }, []);

  const formatDuration = (s) => {
    const m   = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  return {
    callState, callType,
    isMuted, isVideoOff,
    callDuration: formatDuration(callDuration),
    incomingCall,
    // Dùng callback ref thay vì ref object để fix race condition
    localVideoRef:  { current: localVideoRef.current, ref: setLocalVideoRef },
    remoteVideoRef: { current: remoteVideoRef.current, ref: setRemoteVideoRef },
    startCall, answerCall, rejectCall, endCall,
    toggleMute, toggleCam,
  };
}