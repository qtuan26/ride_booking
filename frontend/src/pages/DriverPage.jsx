import useDriverState from '../hooks/useDriverState';
import DriverHeader from '../components/driver/DriverHeader';
import DriverSidebar from '../components/driver/DriverSidebar';
import DriverMap from '../components/driver/DriverMap';
import RideRequestModal from '../components/driver/RideRequestModal';
import ChatPanel from './ChatPanel';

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

      {state.incomingRequest && (
        <RideRequestModal
          request={state.incomingRequest}
          onAccept={state.handleAccept}
          onReject={state.handleReject}
        />
      )}

      <ChatPanel
        tripId={state.chatTripId}
        currentUserId={user.id}
        isOpen={state.chatOpen}
        onClose={() => state.setChatOpen(false)}
        onUnread={() => state.setUnreadCount(n => n + 1)}
      />
    </div>
  );
}