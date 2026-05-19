import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { tripApi, driverApi } from '../services/api';
import { connectWS, disconnectWS } from '../services/ws';
import ChatPanel from './ChatPanel';

// ── Icons ──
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

// ── Modal nhận chuyến ──
function RideRequestModal({ request, onAccept, onReject }) {
  const [countdown, setCountdown] = useState(30);
  const timer = useRef(null);

  useEffect(() => {
    timer.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) { clearInterval(timer.current); onReject('timeout'); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer.current);
  }, []);

  const mins = Math.floor(countdown / 60);
  const secs = countdown % 60;
  const progress = (countdown / 30) * 100;
  const urgent = countdown <= 30;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      <div
        className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden border border-stone-100"
        style={{ animation: 'modalPop 0.35s cubic-bezier(0.34,1.56,0.64,1)' }}
      >
        <div className="h-1.5 bg-stone-100">
          <div
            className={`h-full transition-all duration-1000 ${urgent ? 'bg-red-500' : 'bg-amber-500'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 flex items-center justify-center text-2xl">🛵</div>
              <div>
                <h3 className="font-black text-gray-900 text-lg leading-tight">Chuyến đi mới!</h3>
                <p className="text-gray-400 text-xs">Xác nhận để nhận chuyến</p>
              </div>
            </div>
            <div className={`text-3xl font-black tabular-nums ${urgent ? 'text-red-500' : 'text-amber-600'}`}>
              {mins}:{secs.toString().padStart(2, '0')}
              {/* {mins}:{secs.toString().padStart(0, '30')} */}
            </div>
          </div>

          <div className="space-y-2 mb-5">
            <div className="flex gap-3 items-start bg-emerald-50 border border-emerald-100 rounded-2xl p-3.5">
              <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                <div className="w-2.5 h-2.5 rounded-full bg-white" />
              </div>
              <div>
                <p className="text-xs text-emerald-600 font-bold uppercase tracking-wide mb-0.5">Điểm đón</p>
                <p className="text-sm text-gray-800 font-medium">{request.pickup}</p>
              </div>
            </div>
            <div className="flex justify-center"><div className="w-px h-3 bg-stone-200" /></div>
            <div className="flex gap-3 items-start bg-rose-50 border border-rose-100 rounded-2xl p-3.5">
              <div className="w-6 h-6 rounded-full bg-rose-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                <div className="w-2.5 h-2.5 rounded-full bg-white" />
              </div>
              <div>
                <p className="text-xs text-rose-600 font-bold uppercase tracking-wide mb-0.5">Điểm đến</p>
                <p className="text-sm text-gray-800 font-medium">{request.destination}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3.5 text-center">
              <p className="text-xs text-amber-600 font-medium mb-1">Giá chuyến</p>
              <p className="font-black text-amber-600 text-2xl leading-tight">
                {parseInt(request.price || 0).toLocaleString('vi-VN')}<span className="text-sm font-semibold">đ</span>
              </p>
            </div>
            <div className="bg-sky-50 border border-sky-100 rounded-2xl p-3.5 text-center">
              <p className="text-xs text-sky-600 font-medium mb-1">Khoảng cách</p>
              <p className="font-black text-sky-600 text-2xl leading-tight">
                {request.distanceKm}<span className="text-sm font-semibold"> km</span>
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => onReject('manual')}
              className="flex-1 py-3.5 bg-stone-100 hover:bg-stone-200 text-gray-700 font-semibold rounded-2xl transition text-sm">
              Từ chối
            </button>
            <button onClick={onAccept}
              className="flex-1 py-3.5 text-white font-bold rounded-2xl transition text-sm active:scale-95"
              style={{ background: 'linear-gradient(135deg,#f59e0b,#ea580c)', boxShadow: '0 4px 20px rgba(245,158,11,.35)' }}>
               Nhận chuyến
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main DriverPage ──
export default function DriverPage({ user, onLogout }) {
  const [isOnline, setIsOnline] = useState(null);
  const [location, setLocation] = useState({ lat: 10.7769, lng: 106.7009 });

  const [locationReady, setLocationReady] = useState(false);
  const [incomingRequest, setIncomingRequest] = useState(null);
  const [tripStatus, setTripStatus] = useState('IDLE');
  const [currentTrip, setCurrentTrip] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [earnings, setEarnings] = useState(0);
  const [tripsToday, setTripsToday] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);

  // ── CHAT ADDED ──
  const [chatOpen, setChatOpen]       = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatTripId, setChatTripId]   = useState(null);

  const isOnlineRef = useRef(false);
  const incomingRef = useRef(null);
  const locationIntervalRef = useRef(null);
  useEffect(() => {
  // 1. Restore trạng thái online/offline của driver
  driverApi.getMe()
    .then(res => {
      const d = res.data.data ?? res.data.result ?? res.data;
      if (d.isOnline !== undefined) {
        setIsOnline(d.isOnline);
        isOnlineRef.current = d.isOnline;
      }
      if (d.currentLat && d.currentLng) {
        setLocation({ lat: d.currentLat, lng: d.currentLng });
      }
    })
    .catch(() => {});

  // 2. Restore chuyến đang chạy
  tripApi.getActive()
    .then(res => {
      const data = res.data.data ?? res.data.result ?? res.data;
      if (!data || data.status === 'IDLE') return;

      if (data.status === 'MATCHED') {
        setTripStatus('MATCHED');
        // Tái tạo currentTrip đủ để hiển thị UI và gọi complete
        setCurrentTrip({
          tripId:         data.tripId,
          pickup:         data.pickup,
          destination:    data.destination,
          price:          data.price,
          distanceKm:     data.distanceKm,
          // pickupLat/Lng sẽ null, map sẽ không hiện marker pickup/dest
          // nhưng UI panel vẫn đầy đủ
        });
        setChatTripId(data.tripId);
      }
    })
    .catch(() => {});
}, []); // chỉ chạy 1 lần khi mount

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => { setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocationReady(true); },
        () => setLocationReady(true)
      );
    } else setLocationReady(true);
  }, []);

  useEffect(() => {
    connectWS(user.id, 'DRIVER', (msg) => {
      if (msg.type === 'NEW_RIDE_REQUEST') {
        if (isOnlineRef.current && !incomingRef.current && tripStatus === 'IDLE') {
          console.info("Nhận được cuốc xe mới từ WS:", msg);
          incomingRef.current = msg;
          setIncomingRequest(msg);
        } else {
          tripApi.reject(msg.requestId).catch(() => {});
        }
      }
      if (msg.type === 'TRIP_CANCELLED') {
      setTripStatus('IDLE');
      setCurrentTrip(null);
      setChatOpen(false);
      setChatTripId(null);
      setUnreadCount(0);
      // Giải phóng driver ở FE (backend đã set isBusy=false rồi)
      alert('⚠️ Khách đã hủy chuyến!');
    }
    }, setWsConnected);
    return () => disconnectWS();
  }, [user.id, tripStatus]);

  useEffect(() => {
    if (isOnline && locationReady) {
      locationIntervalRef.current = setInterval(() => {
        navigator.geolocation?.getCurrentPosition((pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLocation(loc);
          driverApi.updateLocation(loc.lat, loc.lng).catch(() => {});
        });
      }, 15000);
    } else {
      clearInterval(locationIntervalRef.current);
    }
    return () => clearInterval(locationIntervalRef.current);
  }, [isOnline, locationReady]);

  const handleToggleOnline = async () => {
    if (statusLoading) return;

    const next = !isOnline;

    setStatusLoading(true);

    try {
      await driverApi.updateStatus(next, location.lat, location.lng);

      isOnlineRef.current = next;
      setIsOnline(next);

    } catch (err) {
      alert(err.response?.data?.message || 'Không thể cập nhật trạng thái');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!incomingRequest || actionLoading) return;
    setActionLoading(true);
    try {
      await tripApi.accept(incomingRequest.requestId);
      setCurrentTrip(incomingRequest);
      setTripStatus('MATCHED');
      setEarnings((e) => e + parseInt(incomingRequest.price || 0));
      setTripsToday((t) => t + 1);
      // ── CHAT ADDED: lưu tripId để mở chat ──
      setChatTripId(incomingRequest.tripId);
      incomingRef.current = null;
      setIncomingRequest(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Cuốc xe đã được gán cho người khác hoặc hết hạn!');
      incomingRef.current = null;
      setIncomingRequest(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (reason) => {
    const currentReq = incomingRef.current || incomingRequest;
    incomingRef.current = null;
    setIncomingRequest(null);
    if (currentReq && currentReq.requestId) {
      try {
        await tripApi.reject(currentReq.requestId);
        console.log(`Đã giải phóng tài xế khỏi request ${currentReq.requestId} do: ${reason}`);
      } catch (err) {
        console.error("Lỗi khi gửi lệnh từ chối lên backend:", err);
      }
    }
  };

  const handleCompleteTrip = async () => {
    if (!currentTrip || actionLoading) return;
    setActionLoading(true);
    try {
      await tripApi.complete(currentTrip.tripId);
      setTripStatus('IDLE');
      setCurrentTrip(null);
      // ── CHAT ADDED: reset chat khi hoàn thành chuyến ──
      setChatOpen(false);
      setChatTripId(null);
      setUnreadCount(0);
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể hoàn thành chuyến');
    } finally {
      setActionLoading(false);
    }
  };

  const statusMeta = tripStatus === 'MATCHED'
    ? { label: 'Đang chạy', dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', desc: 'Đang trên đường đến khách' }
    : isOnline
    ? { label: 'Chờ chuyến', dot: 'bg-sky-500 animate-pulse', text: 'text-sky-700', bg: 'bg-sky-50', border: 'border-sky-200', desc: 'Đang tìm chuyến đi gần bạn' }
    : { label: 'Đang nghỉ', dot: 'bg-gray-300', text: 'text-gray-500', bg: 'bg-stone-50', border: 'border-stone-200', desc: 'Bật online để nhận chuyến' };

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", background: '#f7f6f3' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap');
        @keyframes modalPop {
          from { opacity: 0; transform: scale(.88) translateY(16px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        .panel-scroll::-webkit-scrollbar { width: 4px; }
        .panel-scroll::-webkit-scrollbar-thumb { background: #e7e5e4; border-radius: 4px; }
      `}</style>

      {/* ── Topbar ── */}
      <header className="flex-shrink-0 bg-white border-b border-stone-100 shadow-sm px-5 py-3 flex items-center justify-between z-20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl flex items-center justify-center text-lg"
            style={{ background: 'linear-gradient(135deg,#fef3c7,#fed7aa)' }}>🛵</div>
          <div>
            <p className="font-black text-gray-900 text-sm leading-tight">
              Ride<span style={{ color: '#ea580c' }}>Go</span>
              <span className="ml-2 text-xs font-semibold text-gray-400 bg-stone-100 px-2 py-0.5 rounded-full">Tài xế</span>
            </p>
            <p className="text-xs text-gray-400">{user.fullName} · {user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 bg-stone-50 border border-stone-200 px-2.5 py-1.5 rounded-full">
            <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
            <span className="text-xs font-medium text-gray-500">{wsConnected ? 'Kết nối' : 'Mất kết nối'}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold hidden sm:block ${isOnline ? 'text-emerald-600' : 'text-gray-400'}`}>
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <button
              onClick={handleToggleOnline}
              disabled={statusLoading}
              className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 disabled:opacity-50 ${isOnline ? 'bg-emerald-500' : 'bg-stone-200'}`}
            >
              <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${isOnline ? 'translate-x-7' : 'translate-x-1'}`} />
            </button>
          </div>

          <button onClick={onLogout}
            className="text-xs font-medium text-gray-500 hover:text-gray-800 border border-stone-200 px-3 py-1.5 rounded-xl transition bg-white">
            Đăng xuất
          </button>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ════ LEFT PANEL ════ */}
        <aside className="w-80 flex-shrink-0 flex flex-col bg-white border-r border-stone-100 overflow-y-auto panel-scroll">

          {/* Stats */}
          <div className="p-4 border-b border-stone-50 grid grid-cols-2 gap-3">
            <div className="bg-stone-50 border border-stone-100 rounded-2xl p-4">
              <p className="text-xs text-gray-400 font-medium mb-1">Chuyến hôm nay</p>
              <p className="font-black text-2xl text-gray-900 leading-tight">{tripsToday}</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
              <p className="text-xs text-amber-600 font-medium mb-1">Thu nhập</p>
              <p className="font-black text-2xl text-amber-600 leading-tight">
                {earnings > 0 ? earnings.toLocaleString('vi-VN') : '0'}
                <span className="text-sm font-semibold">đ</span>
              </p>
            </div>
          </div>

          {/* Status */}
          <div className="p-4 border-b border-stone-50">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2.5">Trạng thái</p>
            <div className={`flex items-center gap-3 rounded-2xl p-4 border ${statusMeta.bg} ${statusMeta.border}`}>
              <div className={`w-3 h-3 rounded-full flex-shrink-0 ${statusMeta.dot}`} />
              <div>
                <p className={`font-bold text-sm ${statusMeta.text}`}>{statusMeta.label}</p>
                <p className="text-xs text-gray-400 mt-0.5">{statusMeta.desc}</p>
              </div>
            </div>
          </div>

          {/* Go online button */}
          {!isOnline && (
            <div className="p-4 border-b border-stone-50">
              <button
                onClick={handleToggleOnline}
                disabled={statusLoading}
                className="w-full py-4 rounded-2xl text-white font-black text-sm transition active:scale-95 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg,#10b981,#059669)', boxShadow: '0 4px 20px rgba(16,185,129,.3)' }}
              >
                {statusLoading ? '⏳ Đang xử lý...' : '🟢 Bật Online nhận chuyến'}
              </button>
            </div>
          )}

          {/* Active trip */}
          {tripStatus === 'MATCHED' && currentTrip && (
            <div className="p-4 border-b border-stone-50">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-xl bg-emerald-100 flex items-center justify-center text-sm">🚗</div>
                <p className="font-bold text-gray-900 text-sm">Chuyến đang chạy</p>
                <div className="ml-auto flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-semibold text-emerald-600">Live</span>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex gap-2.5 items-start bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0 mt-1" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-600 mb-0.5">Điểm đón</p>
                    <p className="text-xs text-gray-700 leading-relaxed">{currentTrip.pickup}</p>
                  </div>
                </div>
                <div className="flex justify-center"><div className="w-px h-2.5 bg-stone-200" /></div>
                <div className="flex gap-2.5 items-start bg-rose-50 border border-rose-100 rounded-xl px-3 py-2.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500 flex-shrink-0 mt-1" />
                  <div>
                    <p className="text-xs font-semibold text-rose-600 mb-0.5">Điểm đến</p>
                    <p className="text-xs text-gray-700 leading-relaxed">{currentTrip.destination}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-2xl p-3.5 mb-3">
                <div>
                  <p className="text-xs text-amber-600 font-medium mb-0.5">Giá chuyến</p>
                  <p className="font-black text-xl text-amber-600">
                    {parseInt(currentTrip.price || 0).toLocaleString('vi-VN')}<span className="text-sm font-semibold">đ</span>
                  </p>
                </div>
                <button
                  onClick={handleCompleteTrip}
                  disabled={actionLoading}
                  className="px-4 py-2.5 text-white font-bold rounded-xl text-xs transition active:scale-95 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#10b981,#059669)', boxShadow: '0 4px 14px rgba(16,185,129,.35)' }}
                >
                  {actionLoading ? '⏳...' : '✓ Hoàn thành'}
                </button>
              </div>

              {/* ── CHAT ADDED: nút chat trong active trip ── */}
              <button
                onClick={() => { setChatOpen(true); setUnreadCount(0); }}
                className="relative w-full py-3 bg-blue-500 hover:bg-blue-600 active:scale-95 text-white font-bold rounded-2xl transition text-sm flex items-center justify-center gap-2">
                <span>💬</span>
                Chat với hành khách
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1 shadow-md">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* GPS position */}
          <div className="p-4 border-b border-stone-50">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2.5">Vị trí GPS</p>
            <div className="bg-stone-50 border border-stone-100 rounded-2xl p-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-base flex-shrink-0">📍</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-600 font-medium truncate">
                  {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                </p>
                <p className="text-xs text-gray-300 mt-0.5">{locationReady ? 'GPS sẵn sàng' : 'Đang lấy vị trí...'}</p>
              </div>
              <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${locationReady ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
            </div>
          </div>

          {/* Tips */}
          <div className="p-4 flex-1">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Mẹo kiếm tiền</p>
            <div className="space-y-2.5">
              {[
                { icon: '⚡', tip: 'Giờ cao điểm 7–9h và 17–19h có nhiều chuyến nhất' },
                { icon: '🗺️', tip: 'Di chuyển đến khu vực đông dân cư để nhận chuyến nhanh hơn' },
                { icon: '⭐', tip: 'Duy trì đánh giá cao để được ưu tiên nhận chuyến' },
              ].map((t, i) => (
                <div key={i} className="flex gap-2.5 items-start">
                  <div className="w-7 h-7 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0 text-sm">{t.icon}</div>
                  <p className="text-xs text-gray-500 leading-relaxed pt-1">{t.tip}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* ════ RIGHT MAP ════ */}
        <div className="flex-1 relative overflow-hidden">
          <MapContainer
            center={[location.lat, location.lng]}
            zoom={15}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <Marker position={[location.lat, location.lng]} icon={driverIcon}>
              <Popup><div className="text-sm font-semibold">📍 Vị trí của bạn</div></Popup>
            </Marker>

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
          </MapContainer>

          {/* Offline map overlay */}
          {!isOnline && (
            <div className="absolute inset-0 bg-white/65 backdrop-blur-sm flex items-center justify-center z-10">
              <div className="text-center bg-white rounded-3xl p-8 shadow-xl border border-stone-100 max-w-xs">
                <div className="w-20 h-20 rounded-full bg-stone-50 flex items-center justify-center text-4xl mx-auto mb-4">😴</div>
                <p className="font-black text-gray-900 text-xl mb-1">Bạn đang offline</p>
                <p className="text-gray-400 text-sm leading-relaxed">Dùng nút bên trái để bật online và nhận chuyến</p>
              </div>
            </div>
          )}

          {/* Online pill */}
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
              <span className="text-xs font-semibold text-gray-600">{wsConnected ? 'WebSocket Live' : 'Mất kết nối'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {incomingRequest && (
        <RideRequestModal request={incomingRequest} onAccept={handleAccept} onReject={handleReject} />
      )}

      {/* ── CHAT ADDED: ChatPanel ── */}
      <ChatPanel
        tripId={chatTripId}
        currentUserId={user.id}
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        onUnread={() => setUnreadCount(n => n + 1)}
      />
    </div>
  );
}