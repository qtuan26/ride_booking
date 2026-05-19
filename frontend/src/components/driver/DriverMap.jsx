import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';

const pickupIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  shadowSize: [41, 41],
});
const destIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  shadowSize: [41, 41],
});
const driverIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  shadowSize: [41, 41],
});

// Tự động pan map theo vị trí driver
function MapPanner({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.panTo([lat, lng], { animate: true, duration: 1 });
  }, [lat, lng]);
  return null;
}

export default function DriverMap({ location, tripStatus, currentTrip, driverRoute, isOnline, wsConnected }) {
  return (
    <div className="flex-1 relative overflow-hidden">
      <MapContainer
        center={[location.lat, location.lng]}
        zoom={15}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {/* Auto-pan theo driver */}
        <MapPanner lat={location.lat} lng={location.lng} />

        {/* Driver marker */}
        <Marker position={[location.lat, location.lng]} icon={driverIcon}>
          <Popup><div className="text-sm font-semibold">📍 Vị trí của bạn</div></Popup>
        </Marker>

        {/* Markers pickup + destination khi MATCHED */}
        {tripStatus === 'MATCHED' && currentTrip && (
          <>
            {currentTrip.pickupLat && currentTrip.pickupLng && (
              <Marker position={[currentTrip.pickupLat, currentTrip.pickupLng]} icon={pickupIcon}>
                <Popup>
                  <div className="text-xs font-bold text-emerald-600">🟢 Điểm đón khách</div>
                  <div className="text-xs text-gray-500">{currentTrip.pickup}</div>
                </Popup>
              </Marker>
            )}
            {currentTrip.destinationLat && currentTrip.destinationLng && (
              <Marker position={[currentTrip.destinationLat, currentTrip.destinationLng]} icon={destIcon}>
                <Popup>
                  <div className="text-xs font-bold text-orange-600">🔴 Điểm trả khách</div>
                  <div className="text-xs text-gray-500">{currentTrip.destination}</div>
                </Popup>
              </Marker>
            )}
          </>
        )}

        {/* Polyline: driver → pickup (xanh dương nét đứt) */}
        {driverRoute?.driverToPickup?.coordinates?.length > 0 && (
          <Polyline
            positions={driverRoute.driverToPickup.coordinates}
            pathOptions={{ color: '#3b82f6', weight: 5, opacity: 0.85, dashArray: '10, 6' }}
          />
        )}

        {/* Polyline: pickup → destination (cam nét liền) */}
        {driverRoute?.pickupToDestination?.coordinates?.length > 0 && (
          <Polyline
            positions={driverRoute.pickupToDestination.coordinates}
            pathOptions={{ color: '#f97316', weight: 5, opacity: 0.85 }}
          />
        )}
      </MapContainer>

      {/* Offline overlay */}
      {!isOnline && (
        <div className="absolute inset-0 bg-white/65 backdrop-blur-sm flex items-center justify-center z-10">
          <div className="text-center bg-white rounded-3xl p-8 shadow-xl border border-stone-100 max-w-xs">
            <div className="w-20 h-20 rounded-full bg-stone-50 flex items-center justify-center text-4xl mx-auto mb-4">😴</div>
            <p className="font-black text-gray-900 text-xl mb-1">Bạn đang offline</p>
            <p className="text-gray-400 text-sm leading-relaxed">Dùng nút bên trái để bật online và nhận chuyến</p>
          </div>
        </div>
      )}

      {/* Waiting pill */}
      {isOnline === true && tripStatus === 'IDLE' && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg z-10 flex items-center gap-2 pointer-events-none"
          style={{ background: 'linear-gradient(135deg,#f59e0b,#ea580c)' }}>
          <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
          Đang chờ chuyến mới...
        </div>
      )}

      {/* WS badge */}
      <div className="absolute bottom-5 right-5 bg-white/90 backdrop-blur-sm rounded-xl px-3 py-2 border border-stone-100 shadow z-10 pointer-events-none">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
          <span className="text-xs font-semibold text-gray-600">
            {wsConnected ? 'WebSocket Live' : 'Mất kết nối'}
          </span>
        </div>
      </div>
    </div>
  );
}