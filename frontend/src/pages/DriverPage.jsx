import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { tripApi } from '../services/api';
import { connectWS, disconnectWS } from '../services/ws';

const driverIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  iconSize: [25, 41], iconAnchor: [12, 41],
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  shadowSize: [41, 41],
});

// ─────────────────────────────────────────
// Modal nhận chuyến với countdown
// ─────────────────────────────────────────
function RideRequestModal({ request, onAccept, onReject }) {
  const [countdown, setCountdown] = useState(120);
  const timer = useRef(null);

  useEffect(() => {
    timer.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer.current);
          onReject('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer.current);
  }, []);

  const mins = Math.floor(countdown / 60);
  const secs = countdown % 60;
  const progress = (countdown / 120) * 100;
  const urgent = countdown <= 30;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-bounce-in">

        {/* Timer bar */}
        <div className="h-2 bg-gray-100">
          <div
            className={`h-full transition-all duration-1000 ${urgent ? 'bg-red-500' : 'bg-orange-400'}`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="p-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🛵</span>
              <h3 className="font-bold text-gray-800 text-lg">Chuyến mới!</h3>
            </div>
            <div className={`text-3xl font-bold tabular-nums ${urgent ? 'text-red-500' : 'text-orange-500'}`}>
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>

          {/* Trip details */}
          <div className="space-y-3 mb-5">
            <div className="flex gap-3 items-start bg-green-50 border border-green-100 rounded-xl p-3">
              <span className="mt-0.5 text-lg">🟢</span>
              <div>
                <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide">Điểm đón</p>
                <p className="text-sm text-gray-800 font-medium mt-0.5">{request.pickup}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 px-3">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-gray-300 text-xs">↓</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>
            <div className="flex gap-3 items-start bg-red-50 border border-red-100 rounded-xl p-3">
              <span className="mt-0.5 text-lg">🔴</span>
              <div>
                <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide">Điểm đến</p>
                <p className="text-sm text-gray-800 font-medium mt-0.5">{request.destination}</p>
              </div>
            </div>
          </div>

          {/* Price & distance */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-orange-50 border border-orange-100 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 font-medium">Giá chuyến</p>
              <p className="font-bold text-orange-500 text-xl mt-1">
                {parseInt(request.price || 0).toLocaleString('vi-VN')}
                <span className="text-sm font-normal">đ</span>
              </p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 font-medium">Khoảng cách</p>
              <p className="font-bold text-blue-600 text-xl mt-1">
                {request.distanceKm}
                <span className="text-sm font-normal"> km</span>
              </p>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3">
            <button
              onClick={() => onReject('manual')}
              className="flex-1 py-3.5 bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 font-semibold rounded-xl transition-all"
            >
              ✕ Từ chối
            </button>
            <button
              onClick={onAccept}
              className="flex-1 py-3.5 bg-green-500 hover:bg-green-600 active:scale-95 text-white font-bold rounded-xl transition-all shadow-lg shadow-green-200"
            >
              ✓ Nhận chuyến
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Main DriverPage
// ─────────────────────────────────────────
export default function DriverPage({ user, onLogout }) {
  const [isOnline, setIsOnline] = useState(false);
  const [location, setLocation] = useState({ lat: 10.7769, lng: 106.7009 });
  const [incomingRequest, setIncomingRequest] = useState(null);
  const [tripStatus, setTripStatus] = useState('IDLE'); // IDLE | MATCHED
  const [currentTrip, setCurrentTrip] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [earnings, setEarnings] = useState(0);
  const [tripsToday, setTripsToday] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);

  // Ref để tránh stale closure trong WebSocket callback
  const isOnlineRef = useRef(false);
  const incomingRef = useRef(null);

  // Đồng bộ ref với state
  const toggleOnline = (val) => {
    isOnlineRef.current = val;
    setIsOnline(val);
  };

  // Lấy vị trí thật từ browser
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => console.log('Geolocation unavailable, using default')
      );
    }
  }, []);

  // WebSocket — chỉ connect 1 lần, không reconnect khi isOnline thay đổi
  useEffect(() => {
    console.log('Connecting WebSocket for driver:', user.id);

    const client = connectWS(user.id, 'DRIVER', (msg) => {
      console.log('📨 WS message received:', msg);

      if (msg.type === 'NEW_RIDE_REQUEST') {
        if (isOnlineRef.current) {
          // Chỉ nhận nếu chưa có request đang chờ
          if (!incomingRef.current) {
            console.log('✅ Showing ride request modal');
            incomingRef.current = msg;
            setIncomingRequest(msg);
          } else {
            console.log('⚠️ Already have a pending request, ignoring');
          }
        } else {
          console.log('🔴 Driver offline, ignoring request');
        }
      }
    }, setWsConnected);

    return () => {
      console.log('Disconnecting WebSocket');
      disconnectWS();
    };
  }, [user.id]); // ← CHỈ user.id, không có isOnline

  // ─── Accept ───
  const handleAccept = async () => {
    if (!incomingRequest || actionLoading) return;
    setActionLoading(true);
    try {
      await tripApi.accept(incomingRequest.requestId);
      setCurrentTrip(incomingRequest);
      setTripStatus('MATCHED');
      setEarnings((e) => e + parseInt(incomingRequest.price || 0));
      setTripsToday((t) => t + 1);
      incomingRef.current = null;
      setIncomingRequest(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi nhận chuyến');
    } finally {
      setActionLoading(false);
    }
  };

  // ─── Reject ───
  const handleReject = async (reason) => {
    const req = incomingRequest;
    incomingRef.current = null;
    setIncomingRequest(null);

    if (reason !== 'timeout' && req) {
      try {
        await tripApi.reject(req.requestId);
      } catch (err) {
        console.error('Reject error:', err);
      }
    }
  };

  // ─── Complete trip ───
  const completeTrip = () => {
    setTripStatus('IDLE');
    setCurrentTrip(null);
  };

  return (
    <div className="h-screen flex flex-col bg-gray-900">

      {/* ── Header ── */}
      <div className="bg-gray-800 px-5 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
            {user.fullName?.charAt(0)?.toUpperCase()}
          </div>
          <div>
            <p className="text-white font-semibold text-sm leading-tight">{user.fullName}</p>
            <p className="text-gray-400 text-xs">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* WS status dot */}
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            <span className="text-xs text-gray-400">{wsConnected ? 'Live' : 'Offline'}</span>
          </div>

          {/* Online toggle */}
          <div className="flex items-center gap-2">
            <span className={`text-xs font-medium hidden sm:block ${isOnline ? 'text-green-400' : 'text-gray-500'}`}>
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <button
              onClick={() => toggleOnline(!isOnline)}
              className={`w-12 h-6 rounded-full transition-colors duration-200 relative flex-shrink-0 ${isOnline ? 'bg-green-500' : 'bg-gray-600'}`}
            >
              <span
                className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${isOnline ? 'translate-x-7' : 'translate-x-1'}`}
              />
            </button>
          </div>

          <button
            onClick={onLogout}
            className="text-xs text-gray-400 hover:text-white border border-gray-600 hover:border-gray-400 px-3 py-1.5 rounded-lg transition"
          >
            Đăng xuất
          </button>
        </div>
      </div>

      {/* ── Stats bar ── */}
      <div className="bg-gray-800 border-t border-gray-700 px-5 py-2.5 flex gap-6 flex-shrink-0">
        <div>
          <p className="text-xs text-gray-400">Chuyến hôm nay</p>
          <p className="text-white font-bold text-xl leading-tight">{tripsToday}</p>
        </div>
        <div className="border-l border-gray-700 pl-6">
          <p className="text-xs text-gray-400">Thu nhập</p>
          <p className="text-orange-400 font-bold text-xl leading-tight">
            {earnings.toLocaleString('vi-VN')}đ
          </p>
        </div>
        <div className="border-l border-gray-700 pl-6">
          <p className="text-xs text-gray-400">Trạng thái</p>
          <p className={`font-bold text-xl leading-tight ${
            tripStatus === 'MATCHED' ? 'text-green-400'
            : isOnline ? 'text-blue-400'
            : 'text-gray-500'
          }`}>
            {tripStatus === 'MATCHED' ? '🚗 Đang chạy' : isOnline ? '⏳ Chờ chuyến' : '😴 Nghỉ'}
          </p>
        </div>
      </div>

      {/* ── Map ── */}
      <div className="flex-1 relative overflow-hidden">
        <MapContainer
          center={[location.lat, location.lng]}
          zoom={15}
          style={{ height: '100%', width: '100%' }}
          zoomControl={false}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
          />
          <Marker position={[location.lat, location.lng]} icon={driverIcon}>
            <Popup>
              <div className="text-sm font-semibold">📍 Vị trí của bạn</div>
              <div className="text-xs text-gray-500">{location.lat.toFixed(4)}, {location.lng.toFixed(4)}</div>
            </Popup>
          </Marker>
          {isOnline && (
            <Circle
              center={[location.lat, location.lng]}
              radius={500}
              pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.08, weight: 1.5 }}
            />
          )}
        </MapContainer>

        {/* ── Offline overlay ── */}
        {!isOnline && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 backdrop-blur-sm">
            <div className="text-center bg-gray-900/80 rounded-2xl p-8 shadow-2xl border border-gray-700">
              <div className="text-5xl mb-4">😴</div>
              <p className="text-white text-xl font-bold mb-1">Bạn đang offline</p>
              <p className="text-gray-400 text-sm mb-5">Bật online để bắt đầu nhận chuyến</p>
              <button
                onClick={() => toggleOnline(true)}
                className="px-8 py-3 bg-green-500 hover:bg-green-400 active:scale-95 text-white font-bold rounded-xl transition-all shadow-lg shadow-green-900"
              >
                🟢 Bật Online
              </button>
            </div>
          </div>
        )}

        {/* ── Current trip card (bottom) ── */}
        {tripStatus === 'MATCHED' && currentTrip && (
          <div className="absolute bottom-4 left-4 right-4 bg-white rounded-2xl shadow-2xl p-4 z-10 border border-gray-100">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg">🚗</span>
              <p className="font-bold text-gray-800">Đang thực hiện chuyến</p>
            </div>
            <div className="space-y-2 mb-4">
              <div className="flex gap-2 items-start">
                <span className="mt-0.5 flex-shrink-0">🟢</span>
                <span className="text-sm text-gray-600 line-clamp-1">{currentTrip.pickup}</span>
              </div>
              <div className="flex gap-2 items-start">
                <span className="mt-0.5 flex-shrink-0">🔴</span>
                <span className="text-sm text-gray-600 line-clamp-1">{currentTrip.destination}</span>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <div>
                <p className="text-xs text-gray-400">Giá chuyến</p>
                <p className="text-orange-500 font-bold text-lg">
                  {parseInt(currentTrip.price || 0).toLocaleString('vi-VN')}đ
                </p>
              </div>
              <button
                onClick={completeTrip}
                className="px-5 py-2.5 bg-green-500 hover:bg-green-600 active:scale-95 text-white font-semibold rounded-xl text-sm transition-all shadow-md"
              >
                ✓ Hoàn thành
              </button>
            </div>
          </div>
        )}

        {/* ── Online indicator ── */}
        {isOnline && tripStatus === 'IDLE' && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-green-500 text-white text-xs font-semibold px-4 py-1.5 rounded-full shadow-md z-10 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
            Đang chờ chuyến...
          </div>
        )}
      </div>

      {/* ── Incoming request modal ── */}
      {incomingRequest && (
        <RideRequestModal
          request={incomingRequest}
          onAccept={handleAccept}
          onReject={handleReject}
        />
      )}
    </div>
  );
}