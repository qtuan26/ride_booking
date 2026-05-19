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

export const toggleAudio = (enabled) => {
  localStream?.getAudioTracks().forEach(t => { t.enabled = enabled; });
};

export const toggleVideo = (enabled) => {
  localStream?.getVideoTracks().forEach(t => { t.enabled = enabled; });
};

export const cleanup = () => {
  localStream?.getTracks().forEach(t => t.stop());
  peerConnection?.close();
  localStream    = null;
  peerConnection = null;
};