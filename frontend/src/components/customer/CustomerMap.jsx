import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { geocodeApi } from '../../services/api';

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

function MapClickHandler({ mode, onPickup, onDestination, disabled }) {
  useMapEvents({
    click: async (e) => {
      if (disabled) return;
      const { lat, lng } = e.latlng;
      try {
        const result = await geocodeApi.reverse(lat, lng);
        const address = result.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        if (mode === 'pickup') onPickup({ lat, lng, address });
        else onDestination({ lat, lng, address });
      } catch {
        const address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        if (mode === 'pickup') onPickup({ lat, lng, address });
        else onDestination({ lat, lng, address });
      }
    },
  });
  return null;
}

export default function CustomerMap({
  mapMode, pickup, destination,
  route, status, etaInfo, isBooked,
  onPickup, onDestination, onReset,
}) {
  return (
    <div className="flex-1 relative">
      <MapContainer
        center={[10.7769, 106.7009]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
        />

        <MapClickHandler
          mode={mapMode}
          disabled={isBooked}
          onPickup={onPickup}
          onDestination={onDestination}
        />

        {pickup?.lat && (
          <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
            <Popup><b>🟢 Điểm đón</b><br /><span className="text-xs">{pickup.address}</span></Popup>
          </Marker>
        )}
        {destination?.lat && (
          <Marker position={[destination.lat, destination.lng]} icon={destIcon}>
            <Popup><b>🔴 Điểm đến</b><br /><span className="text-xs">{destination.address}</span></Popup>
          </Marker>
        )}
        {status === 'MATCHED' && etaInfo?.driverLat && (
          <Marker position={[etaInfo.driverLat, etaInfo.driverLng]} icon={driverIcon}>
            <Popup>
              <b>🚗 Tài xế</b><br />
              <span className="text-xs">Đến trong ~{etaInfo.etaMinutes} phút</span>
            </Popup>
          </Marker>
        )}
        {route && (
          <Polyline positions={route} pathOptions={{ color: '#f97316', weight: 4, opacity: 0.8 }} />
        )}
      </MapContainer>

      {/* Hint click map */}
      {!isBooked && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur
          px-4 py-2 rounded-full text-sm text-gray-600 shadow-md pointer-events-none z-10">
          {mapMode === 'pickup' ? '🟢 Click chọn điểm đón' : '🔴 Click chọn điểm đến'}
        </div>
      )}

      {/* Searching overlay */}
      {status === 'SEARCHING' && (
        <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-20">
          <div className="bg-white rounded-2xl p-6 text-center shadow-2xl">
            <div className="text-4xl mb-3 animate-bounce">🛵</div>
            <p className="font-semibold text-gray-800">Đang tìm tài xế...</p>
            <p className="text-xs text-gray-400 mt-1">Vui lòng chờ trong giây lát</p>
          </div>
        </div>
      )}

      {/* Completed overlay */}
      {status === 'COMPLETED' && (
        <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-20">
          <div className="bg-white rounded-2xl p-8 text-center shadow-2xl">
            <div className="text-5xl mb-3">🎉</div>
            <p className="font-bold text-gray-800 text-lg">Chuyến hoàn thành!</p>
            <p className="text-xs text-gray-400 mt-1 mb-4">Cảm ơn bạn đã sử dụng dịch vụ</p>
            <button onClick={onReset}
              className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl transition">
              Đặt chuyến mới
            </button>
          </div>
        </div>
      )}
    </div>
  );
}