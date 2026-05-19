export default function CallPanel({
  callState, callType, callDuration,
  isMuted, isVideoOff,
  incomingCall,
  localVideoRef, remoteVideoRef,
  targetName,
  onStartVoice, onStartVideo,
  onAnswer, onReject, onHangup,
  onToggleMute, onToggleCam,
}) {

  // ── Cuộc gọi đến ──
  if (callState === 'receiving' && incomingCall) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9998] p-4">
        <div className="bg-white rounded-3xl p-8 text-center shadow-2xl w-full max-w-xs">
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center text-4xl mx-auto mb-4 animate-bounce">
            {incomingCall.callType === 'video' ? '📹' : '📞'}
          </div>
          <p className="font-black text-gray-900 text-xl mb-1">{targetName}</p>
          <p className="text-gray-400 text-sm mb-8">
            Cuộc gọi {incomingCall.callType === 'video' ? 'video' : 'thoại'} đến...
          </p>
          <div className="flex gap-6 justify-center">
            <button onClick={onReject}
              className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white text-2xl transition active:scale-95 shadow-lg">
              📵
            </button>
            <button onClick={onAnswer}
              className="w-16 h-16 rounded-full bg-green-500 hover:bg-green-600 flex items-center justify-center text-white text-2xl transition active:scale-95 shadow-lg animate-pulse">
              📞
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Đang gọi / Đã kết nối ──
  if (callState === 'calling' || callState === 'connected') {
    return (
      <div className="fixed inset-0 bg-gray-900 flex flex-col z-[9998]">

        {/* Video area */}
        {callType === 'video' ? (
          <div className="flex-1 relative bg-black">
            {/* Remote — full screen */}
            <video ref={remoteVideoRef} autoPlay playsInline
              className="w-full h-full object-cover" />
            {/* Local — picture-in-picture */}
            <div className="absolute bottom-4 right-4 w-28 h-40 rounded-2xl overflow-hidden border-2 border-white shadow-2xl bg-gray-800">
              <video ref={localVideoRef} autoPlay playsInline muted
                className="w-full h-full object-cover scale-x-[-1]" />
            </div>
          </div>
        ) : (
          // Voice call
          <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-b from-gray-800 to-gray-900">
            <div className="w-28 h-28 rounded-full bg-gray-700 flex items-center justify-center text-6xl mb-6 shadow-2xl">
              🧑
            </div>
            <p className="text-white font-bold text-2xl mb-2">{targetName}</p>
            <p className="text-gray-400 text-sm">
              {callState === 'calling' ? '⏳ Đang gọi...' : `🟢 ${callDuration}`}
            </p>
            {/* Audio elements ẩn */}
            <video ref={remoteVideoRef} autoPlay playsInline className="hidden" />
            <video ref={localVideoRef}  autoPlay playsInline muted className="hidden" />
          </div>
        )}

        {/* Controls */}
        <div className="bg-gray-900 px-8 py-6 flex items-center justify-center gap-6">
          <button onClick={onToggleMute}
            title={isMuted ? 'Bật mic' : 'Tắt mic'}
            className={`w-14 h-14 rounded-full flex items-center justify-center text-xl transition active:scale-95 shadow-lg
              ${isMuted ? 'bg-red-500' : 'bg-gray-700 hover:bg-gray-600'} text-white`}>
            {isMuted ? '🔇' : '🎤'}
          </button>

          <button onClick={onHangup}
            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white text-2xl transition active:scale-95 shadow-xl">
            📵
          </button>

          {callType === 'video' && (
            <button onClick={onToggleCam}
              title={isVideoOff ? 'Bật camera' : 'Tắt camera'}
              className={`w-14 h-14 rounded-full flex items-center justify-center text-xl transition active:scale-95 shadow-lg
                ${isVideoOff ? 'bg-red-500' : 'bg-gray-700 hover:bg-gray-600'} text-white`}>
              {isVideoOff ? '🚫' : '📷'}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── Idle: 2 nút gọi nhỏ (hiển thị trong sidebar) ──
  return (
    <div className="flex gap-2">
      <button onClick={onStartVoice}
        className="flex-1 py-2.5 bg-green-500 hover:bg-green-600 active:scale-95 text-white font-semibold rounded-xl transition text-sm flex items-center justify-center gap-1.5">
        📞 Gọi thoại
      </button>
      <button onClick={onStartVideo}
        className="flex-1 py-2.5 bg-purple-500 hover:bg-purple-600 active:scale-95 text-white font-semibold rounded-xl transition text-sm flex items-center justify-center gap-1.5">
        📹 Video
      </button>
    </div>
  );
}