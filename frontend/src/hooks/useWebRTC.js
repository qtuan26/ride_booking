import { useState, useEffect, useRef, useCallback } from 'react';
import {
  getLocalStream, createPeerConnection, addLocalStream,
  createOffer, handleOffer, handleAnswer, addIceCandidate,
  toggleAudio, toggleVideo, cleanup,
} from '../services/webrtc';
import { sendWebRTCSignal, subscribeWebRTC } from '../services/ws';

export default function useWebRTC({ currentUserId, targetUserId, tripId }) {
  const [callState, setCallState]       = useState('idle');
  // 'idle' | 'calling' | 'receiving' | 'connected'
  const [callType, setCallType]         = useState('voice');
  const [isMuted, setIsMuted]           = useState(false);
  const [isVideoOff, setIsVideoOff]     = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [incomingCall, setIncomingCall] = useState(null);

  const localVideoRef  = useRef(null);
  const remoteVideoRef = useRef(null);
  const timerRef       = useRef(null);
  const wsSubRef       = useRef(null);

  // Dùng ref để tránh stale closure — không cần re-subscribe WS
  const targetUserIdRef = useRef(targetUserId);
  const tripIdRef       = useRef(tripId);
  const callStateRef    = useRef('idle');

  useEffect(() => { targetUserIdRef.current = targetUserId; }, [targetUserId]);
  useEffect(() => { tripIdRef.current = tripId; }, [tripId]);

  // ── Dọn dẹp nội bộ (không gửi signal) ──
  const cleanupCall = useCallback(() => {
    cleanup();
    clearInterval(timerRef.current);
    callStateRef.current = 'idle';
    setCallState('idle');
    setCallDuration(0);
    setIsMuted(false);
    setIsVideoOff(false);
    setIncomingCall(null);
    window.__pendingOffer = null;
  }, []);

  // ── Bắt đầu đếm giờ ──
  const startTimer = useCallback(() => {
    setCallDuration(0);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCallDuration(d => d + 1);
    }, 1000);
  }, []);

  // ── Xử lý signal từ WS ──
  // Dùng ref để lưu handler mới nhất, tránh re-subscribe liên tục
  const handleSignalRef = useRef(null);
  handleSignalRef.current = async (signal) => {
    console.log('📡 WebRTC signal nhận:', signal.type);

    switch (signal.type) {
      case 'CALL_OFFER':
        // Bỏ qua nếu đang trong cuộc gọi khác
        if (callStateRef.current !== 'idle') {
          sendWebRTCSignal({
            type: 'CALL_BUSY',
            tripId: signal.tripId,
            fromUserId: currentUserId,
            targetUserId: signal.fromUserId,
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

  // ── Subscribe WebRTC — chỉ 1 lần khi mount ──
  useEffect(() => {
    if (!currentUserId) return;

    // Dùng wrapper function trỏ vào ref để luôn gọi handler mới nhất
    const stableHandler = (signal) => handleSignalRef.current(signal);

    // Delay nhỏ để đảm bảo WS đã connect
    const timer = setTimeout(() => {
      wsSubRef.current = subscribeWebRTC(currentUserId, stableHandler);
    }, 500);

    return () => {
      clearTimeout(timer);
      wsSubRef.current?.unsubscribe();
      cleanupCall();
    };
  }, [currentUserId]); // chỉ depend currentUserId

  // ── Gọi đi ──
  const startCall = useCallback(async (type = 'voice') => {
    const tuid = targetUserIdRef.current;
    const tid  = tripIdRef.current;

    if (!tuid) { alert('Chưa có thông tin đối phương'); return; }
    if (callStateRef.current !== 'idle') return;

    callStateRef.current = 'calling';
    setCallType(type);
    setCallState('calling');

    try {
      const stream = await getLocalStream(type);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      createPeerConnection(
        (candidate) => sendWebRTCSignal({
          type: 'ICE_CANDIDATE', tripId: tid,
          fromUserId: currentUserId, targetUserId: tuid, candidate,
        }),
        (remoteStream) => {
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        },
        (state) => {
          console.log('PeerConnection state:', state);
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
  }, [currentUserId, cleanupCall]);

  // ── Nghe máy ──
  const answerCall = useCallback(async () => {
    const ic  = incomingCall;
    const tid = tripIdRef.current;
    if (!ic) return;

    try {
      const stream = await getLocalStream(callType);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      createPeerConnection(
        (candidate) => sendWebRTCSignal({
          type: 'ICE_CANDIDATE', tripId: tid,
          fromUserId: currentUserId, targetUserId: ic.callerId, candidate,
        }),
        (remoteStream) => {
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        },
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

      callStateRef.current = 'connected';
      setCallState('connected');
      setIncomingCall(null);
      startTimer();

    } catch (err) {
      console.error('answerCall error:', err);
      rejectCall();
    }
  }, [currentUserId, callType, incomingCall, cleanupCall, startTimer]);

  // ── Từ chối ──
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

  // ── Kết thúc ──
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

  // ── Toggle mic ──
  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      toggleAudio(prev); // prev=true đang muted → bật lại audio
      return !prev;
    });
  }, []);

  // ── Toggle camera ──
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
    localVideoRef, remoteVideoRef,
    startCall, answerCall, rejectCall, endCall,
    toggleMute, toggleCam,
  };
}