import useDriverState from '../hooks/useDriverState';
import DriverHeader from '../components/driver/DriverHeader';
import DriverSidebar from '../components/driver/DriverSidebar';
import DriverMap from '../components/driver/DriverMap';
import RideRequestModal from '../components/driver/RideRequestModal';
import ChatPanel from './ChatPanel';
import CallPanel from '../components/call/CallPanel';  // ← thêm

export default function DriverPage({ user, onLogout }) {
  const state = useDriverState(user);

  return (
    <div className="h-screen flex flex-col overflow-hidden"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", background: '#f7f6f3' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap');
        @keyframes modalPop {
          from { opacity: 0; transform: scale(.88) translateY(16px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        .panel-scroll::-webkit-scrollbar { width: 4px; }
        .panel-scroll::-webkit-scrollbar-thumb { background: #e7e5e4; border-radius: 4px; }
      `}</style>

      <DriverHeader
        user={user}
        isOnline={state.isOnline}
        wsConnected={state.wsConnected}
        statusLoading={state.statusLoading}
        onToggle={state.handleToggleOnline}
        onLogout={onLogout}
      />

      <div className="flex flex-1 overflow-hidden">
        <DriverSidebar
          isOnline={state.isOnline}
          statusLoading={state.statusLoading}
          onToggleOnline={state.handleToggleOnline}
          tripStatus={state.tripStatus}
          currentTrip={state.currentTrip}
          actionLoading={state.actionLoading}
          earnings={state.earnings}
          tripsToday={state.tripsToday}
          location={state.location}
          locationReady={state.locationReady}
          chatOpen={state.chatOpen}
          unreadCount={state.unreadCount}
          setChatOpen={state.setChatOpen}
          setUnreadCount={state.setUnreadCount}
          onCompleteTrip={state.handleCompleteTrip}
          webrtc={state.webrtc}
        />

        <DriverMap
          location={state.location}
          tripStatus={state.tripStatus}
          currentTrip={state.currentTrip}
          driverRoute={state.driverRoute}
          isOnline={state.isOnline}
          wsConnected={state.wsConnected}
        />
      </div>

      {/* Ride request modal */}
      {state.incomingRequest && (
        <RideRequestModal
          request={state.incomingRequest}
          onAccept={state.handleAccept}
          onReject={state.handleReject}
        />
      )}

      {/* Chat panel */}
      <ChatPanel
        tripId={state.chatTripId}
        currentUserId={user.id}
        isOpen={state.chatOpen}
        onClose={() => state.setChatOpen(false)}
        onUnread={() => state.setUnreadCount(n => n + 1)}
      />

      {/* CallPanel full-screen — hiện khi calling / connected / receiving */}
      {state.webrtc && ['calling', 'connected', 'receiving'].includes(state.webrtc.callState) && (
        <CallPanel
          callState={state.webrtc.callState}
          callType={state.webrtc.callType}
          callDuration={state.webrtc.callDuration}
          isMuted={state.webrtc.isMuted}
          isVideoOff={state.webrtc.isVideoOff}
          incomingCall={state.webrtc.incomingCall}
          localVideoRef={state.webrtc.localVideoRef}
          remoteVideoRef={state.webrtc.remoteVideoRef}
          targetName="Hành khách"
          onStartVoice={() => state.webrtc.startCall('voice')}
          onStartVideo={() => state.webrtc.startCall('video')}
          onAnswer={state.webrtc.answerCall}
          onReject={state.webrtc.rejectCall}
          onHangup={state.webrtc.endCall}
          onToggleMute={state.webrtc.toggleMute}
          onToggleCam={state.webrtc.toggleCam}
        />
      )}
    </div>
  );
}