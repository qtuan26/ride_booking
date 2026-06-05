const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

let peerConnection = null;
let localStream    = null;

export const getLocalStream = async (callType = 'voice') => {
  localStream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: callType === 'video'
      ? { width: 640, height: 480, facingMode: 'user' }
      : false,
  });
  return localStream;
};

export const createPeerConnection = (onIceCandidate, onRemoteStream, onStateChange) => {
  peerConnection = new RTCPeerConnection(ICE_SERVERS);

  peerConnection.onicecandidate = (e) => {
    if (e.candidate) onIceCandidate(e.candidate);
  };

  peerConnection.ontrack = (e) => {
    if (e.streams?.[0]) onRemoteStream(e.streams[0]);
  };

  peerConnection.onconnectionstatechange = () => {
    onStateChange(peerConnection.connectionState);
  };

  return peerConnection;
};

export const addLocalStream = (stream) => {
  stream.getTracks().forEach(track => {
    peerConnection?.addTrack(track, stream);
  });
};

export const createOffer = async () => {
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  return offer;
};

export const handleOffer = async (offerSdp) => {
  await peerConnection.setRemoteDescription(new RTCSessionDescription(offerSdp));
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);
  return answer;
};

export const handleAnswer = async (answerSdp) => {
  await peerConnection.setRemoteDescription(new RTCSessionDescription(answerSdp));
};

export const addIceCandidate = async (candidate) => {
  try {
    if (peerConnection) {
      await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    }
  } catch (e) {
    console.warn('addIceCandidate error:', e);
  }
};

// FIX: isMuted=true nghĩa là đang tắt mic → enabled phải là false
// Hook gọi toggleAudio(prev) với prev=true khi đang muted
// → cần enable lại → track.enabled = !isMuted
export const toggleAudio = (isMuted) => {
  localStream?.getAudioTracks().forEach(t => { t.enabled = isMuted; });
  // isMuted=true → đang muted → bật lại → enabled=true ✓
  // isMuted=false → đang bật → tắt đi → enabled=false ✓
};

// Tương tự cho video
export const toggleVideo = (isVideoOff) => {
  localStream?.getVideoTracks().forEach(t => { t.enabled = isVideoOff; });
};

export const cleanup = () => {
  localStream?.getTracks().forEach(t => t.stop());
  peerConnection?.close();
  localStream    = null;
  peerConnection = null;
};