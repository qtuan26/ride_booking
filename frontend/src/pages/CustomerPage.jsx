import { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { tripApi, geocodeApi, routeApi } from '../services/api';
import { connectWS, disconnectWS } from '../services/ws';

// Custom marker icons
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

// Component nhận click trên map
function MapClickHandler({ mode, onPickup, onDestination }) {
  useMapEvents({
    click: async (e) => {
      const { lat, lng } = e.latlng;
      const result = await geocodeApi.reverse(lat, lng);
      const address = result.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      if (mode === 'pickup') onPickup({ lat, lng, address });
      else onDestination({ lat, lng, address });
    },
  });
  return null;
}

// Autocomplete địa chỉ
function AddressSearch({ placeholder, value, onSelect, icon }) {
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);

  const search = useCallback((q) => {
    clearTimeout(timer.current);
    if (q.length < 3) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      const data = await geocodeApi.search(q);
      setResults(data.slice(0, 5));
      setOpen(true);
    }, 400);
  }, []);

  return (
    <div className="relative">
      <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
        <span className="px-3 text-lg">{icon}</span>
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
          onFocus={() => results.length > 0 && setOpen(true)}
          className="flex-1 py-3 pr-3 focus:outline-none text-sm"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-50 w-full bg-white border border-gray-200 rounded-xl shadow-lg mt-1 max-h-48 overflow-y-auto">
          {results.map((r, i) => (
            <button
              key={i}
              className="w-full text-left px-4 py-2.5 text-xs text-gray-700 hover:bg-orange-50 border-b border-gray-100 last:border-0"
              onClick={() => {
                const loc = { lat: parseFloat(r.lat), lng: parseFloat(r.lon), address: r.display_name };
                setQuery(r.display_name);
                setOpen(false);
                onSelect(loc);
              }}
            >
              📍 {r.display_name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const STATUS_CONFIG = {
  IDLE: { color: 'bg-gray-100 text-gray-600', icon: '🗺️', text: 'Click vào bản đồ để chọn điểm đón & điểm đến' },
  SEARCHING: { color: 'bg-blue-50 text-blue-700', icon: '🔍', text: 'Đang tìm tài xế gần nhất...' },
  MATCHED: { color: 'bg-green-50 text-green-700', icon: '✅', text: 'Tìm được tài xế! Đang đến đón bạn.' },
  CANCELLED: { color: 'bg-red-50 text-red-600', icon: '❌', text: 'Không tìm được tài xế. Vui lòng thử lại.' },
};

export default function CustomerPage({ user, onLogout }) {
  const [mapMode, setMapMode] = useState('pickup'); // 'pickup' | 'destination'
  const [pickup, setPickup] = useState(null);
  const [destination, setDestination] = useState(null);
  const [route, setRoute] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [vehicleType, setVehicleType] = useState('BIKE');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [status, setStatus] = useState('IDLE');
  const [tripId, setTripId] = useState(null);
  const [driverInfo, setDriverInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch route khi có cả pickup và destination
  useEffect(() => {
    if (pickup && destination) {
      routeApi.getRoute(pickup, destination).then((r) => {
        if (r) {
          setRoute(r.coordinates);
          setRouteInfo({ distanceKm: r.distanceKm, durationMinutes: r.durationMinutes });
        }
      });
    }
  }, [pickup, destination]);

  // WebSocket
  useEffect(() => {
    connectWS(user.id, user.role, (msg) => {
      if (msg.type === 'MATCHED') {
        setStatus('MATCHED');
        setDriverInfo({ driverId: msg.driverId, rating: msg.rating });
      } else if (msg.type === 'CANCELLED') {
        setStatus('CANCELLED');
      }
    });
    return () => disconnectWS();
  }, [user.id]);

  const calcPrice = () => {
    if (!routeInfo) return 0;
    const base = vehicleType === 'BIKE' ? 10000 : 15000;
    return Math.round(parseFloat(routeInfo.distanceKm) * base / 1000) * 1000;
  };

  const handleBook = async () => {
    if (!pickup || !destination) return;
    setLoading(true);
    try {
      const price = calcPrice();
      const res = await tripApi.book({
        pickupLng: pickup.lng,
        pickupLat: pickup.lat,
        pickupAddress: pickup.address,
        destinationLng: destination.lng,
        destinationLat: destination.lat,
        destinationAddress: destination.address,
        vehicleType,
        paymentMethod,
        distanceKm: parseFloat(routeInfo?.distanceKm || 0),
        durationMinutes: parseInt(routeInfo?.durationMinutes || 0),
        price,
      });
      setTripId(res.data.data.tripId);
      setStatus('SEARCHING');
    } catch (err) {
      alert(err.response?.data?.message || 'Đặt chuyến thất bại');
    } finally {
      setLoading(false);
    }
  };

  const resetBooking = () => {
    setStatus('IDLE');
    setPickup(null);
    setDestination(null);
    setRoute(null);
    setRouteInfo(null);
    setDriverInfo(null);
    setTripId(null);
    setMapMode('pickup');
  };

  const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG.IDLE;
  const price = calcPrice();

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm px-6 py-3 flex items-center justify-between z-10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🛵</span>
          <span className="font-bold text-gray-800 text-lg">RideBooking</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-semibold text-gray-800">{user.fullName}</p>
            <p className="text-xs text-gray-400">{user.email}</p>
          </div>
          <button onClick={onLogout} className="text-xs text-red-400 hover:text-red-600 border border-red-200 px-3 py-1.5 rounded-lg">
            Đăng xuất
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left panel */}
        <div className="w-96 bg-white shadow-md z-10 flex flex-col overflow-y-auto p-5 gap-4">
          <h2 className="font-bold text-gray-700 text-base">Đặt chuyến</h2>

          {/* Mode selector */}
          <div className="flex gap-2 bg-gray-100 p-1 rounded-xl">
            <button
              onClick={() => setMapMode('pickup')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${mapMode === 'pickup' ? 'bg-white shadow text-green-600' : 'text-gray-500'}`}
            >
              🟢 Điểm đón
            </button>
            <button
              onClick={() => setMapMode('destination')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${mapMode === 'destination' ? 'bg-white shadow text-red-500' : 'text-gray-500'}`}
            >
              🔴 Điểm đến
            </button>
          </div>

          {/* Address search */}
          <AddressSearch
            placeholder="Tìm điểm đón..."
            value={pickup?.address}
            icon="🟢"
            onSelect={(loc) => { setPickup(loc); setMapMode('destination'); }}
          />
          <AddressSearch
            placeholder="Tìm điểm đến..."
            value={destination?.address}
            icon="🔴"
            onSelect={(loc) => setDestination(loc)}
          />

          {/* Selected addresses */}
          {pickup && (
            <div className="bg-green-50 rounded-xl p-3 text-xs text-green-700">
              <span className="font-semibold">Đón:</span> {pickup.address.slice(0, 80)}...
            </div>
          )}
          {destination && (
            <div className="bg-red-50 rounded-xl p-3 text-xs text-red-600">
              <span className="font-semibold">Đến:</span> {destination.address.slice(0, 80)}...
            </div>
          )}

          {/* Route info */}
          {routeInfo && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-500">Khoảng cách</p>
                <p className="font-bold text-blue-700 text-lg">{routeInfo.distanceKm} km</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-500">Thời gian</p>
                <p className="font-bold text-purple-700 text-lg">{routeInfo.durationMinutes} phút</p>
              </div>
            </div>
          )}

          {/* Vehicle type */}
          <div>
            <p className="text-xs font-semibold text-gray-500 mb-2">Loại xe</p>
            <div className="flex gap-2">
              {[['BIKE', '🛵', 'Xe máy'], ['CAR', '🚗', 'Ô tô']].map(([v, icon, label]) => (
                <button
                  key={v}
                  onClick={() => setVehicleType(v)}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition ${vehicleType === v ? 'border-orange-400 bg-orange-50 text-orange-600' : 'border-gray-200 text-gray-600'}`}
                >
                  {icon} {label}
                </button>
              ))}
            </div>
          </div>

          {/* Payment method */}
          <div>
            <p className="text-xs font-semibold text-gray-500 mb-2">Thanh toán</p>
            <div className="flex gap-2">
              {[['CASH', '💵', 'Tiền mặt'], ['CARD', '💳', 'Thẻ']].map(([v, icon, label]) => (
                <button
                  key={v}
                  onClick={() => setPaymentMethod(v)}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition ${paymentMethod === v ? 'border-orange-400 bg-orange-50 text-orange-600' : 'border-gray-200 text-gray-600'}`}
                >
                  {icon} {label}
                </button>
              ))}
            </div>
          </div>

          {/* Price */}
          {price > 0 && (
            <div className="bg-orange-50 rounded-xl p-4 flex justify-between items-center">
              <span className="text-sm text-gray-600">Giá ước tính</span>
              <span className="text-xl font-bold text-orange-500">
                {price.toLocaleString('vi-VN')} đ
              </span>
            </div>
          )}

          {/* Status */}
          <div className={`rounded-xl p-3 text-sm flex items-center gap-2 ${statusCfg.color}`}>
            <span className="text-lg">{statusCfg.icon}</span>
            <span>{statusCfg.text}</span>
          </div>

          {/* Driver info khi matched */}
          {driverInfo && status === 'MATCHED' && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <p className="font-semibold text-green-700 mb-1">🧑‍💼 Tài xế đã nhận chuyến</p>
              <p className="text-sm text-gray-600">ID: {driverInfo.driverId?.slice(-8)}</p>
              <p className="text-sm text-gray-600">⭐ {driverInfo.rating}</p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 mt-auto">
            {(status === 'IDLE' || status === 'CANCELLED') && (
              <button
                onClick={handleBook}
                disabled={!pickup || !destination || loading}
                className="flex-1 py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loading ? '⏳ Đang đặt...' : '🛵 Đặt chuyến'}
              </button>
            )}
            {status === 'SEARCHING' && (
              <button onClick={resetBooking} className="flex-1 py-3.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition">
                Huỷ tìm kiếm
              </button>
            )}
            {(status === 'MATCHED' || status === 'CANCELLED') && (
              <button onClick={resetBooking} className="flex-1 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition">
                Đặt chuyến mới
              </button>
            )}
          </div>
        </div>

        {/* Map */}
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
              onPickup={(loc) => { setPickup(loc); setMapMode('destination'); }}
              onDestination={setDestination}
            />
            {pickup && (
              <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
                <Popup>📍 Điểm đón<br />{pickup.address}</Popup>
              </Marker>
            )}
            {destination && (
              <Marker position={[destination.lat, destination.lng]} icon={destIcon}>
                <Popup>🏁 Điểm đến<br />{destination.address}</Popup>
              </Marker>
            )}
            {route && <Polyline positions={route} color="#f97316" weight={4} opacity={0.8} />}
          </MapContainer>

          {/* Map hint */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur px-4 py-2 rounded-full text-sm text-gray-600 shadow-md pointer-events-none z-10">
            {mapMode === 'pickup' ? '🟢 Click chọn điểm đón' : '🔴 Click chọn điểm đến'}
          </div>

          {/* Searching spinner overlay */}
          {status === 'SEARCHING' && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-20">
              <div className="bg-white rounded-2xl p-6 text-center shadow-2xl">
                <div className="text-4xl mb-3 animate-bounce">🛵</div>
                <p className="font-semibold text-gray-800">Đang tìm tài xế...</p>
                <p className="text-xs text-gray-400 mt-1">Vui lòng chờ trong giây lát</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}