import useCustomerState from '../hooks/useCustomerState';
import CustomerHeader   from '../components/customer/CustomerHeader';
import CustomerSidebar  from '../components/customer/CustomerSidebar';
import CustomerMap      from '../components/customer/CustomerMap';
import ChatPanel        from '../pages/ChatPanel';

export default function CustomerPage({ user, onLogout }) {
  const state = useCustomerState(user);

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      <CustomerHeader user={user} onLogout={onLogout} />

      <div className="flex flex-1 overflow-hidden">
        <CustomerSidebar
          mapMode={state.mapMode}           setMapMode={state.setMapMode}
          pickup={state.pickup}             setPickup={state.setPickup}
          destination={state.destination}   setDestination={state.setDestination}
          vehicleType={state.vehicleType}   setVehicleType={state.setVehicleType}
          paymentMethod={state.paymentMethod} setPaymentMethod={state.setPaymentMethod}
          status={state.status}             tripId={state.tripId}
          driverInfo={state.driverInfo}     etaInfo={state.etaInfo}
          routeInfo={state.routeInfo}       price={state.price}
          loading={state.loading}           gettingLocation={state.gettingLocation}
          isBooked={state.isBooked}
          chatOpen={state.chatOpen}         setChatOpen={state.setChatOpen}
          unreadCount={state.unreadCount}   setUnreadCount={state.setUnreadCount}
          handleBook={state.handleBook}
          handleCancel={state.handleCancel}
          resetState={state.resetState}
          handleUseCurrentLocation={state.handleUseCurrentLocation}
        />

        <CustomerMap
          mapMode={state.mapMode}
          pickup={state.pickup}
          destination={state.destination}
          route={state.route}
          status={state.status}
          etaInfo={state.etaInfo}
          isBooked={state.isBooked}
          onPickup={(loc) => { state.setPickup(loc); state.setMapMode('destination'); }}
          onDestination={state.setDestination}
          onReset={state.resetState}
        />
      </div>

      <ChatPanel
        tripId={state.tripId}
        currentUserId={user.id}
        isOpen={state.chatOpen}
        onClose={() => state.setChatOpen(false)}
        onUnread={() => state.setUnreadCount(n => n + 1)}
      />
    </div>
  );
}