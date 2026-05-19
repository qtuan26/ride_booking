import { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { tripApi, geocodeApi, routeApi } from '../services/api';
import { connectWS, disconnectWS } from '../services/ws';
import ChatPanel from './ChatPanel'; // ── CHAT ADDED ──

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

// ── Map click handler ──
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

// ── Address search with autocomplete ──
function AddressSearch({ placeholder, value, onSelect, icon, disabled }) {
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const timer = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (value && value !== query) setQuery(value);
  }, [value]);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const search = useCallback((q) => {
    clearTimeout(timer.current);
    if (q.length < 3) { setResults([]); setOpen(false); return; }
    setSearching(true);
    timer.current = setTimeout(async () => {
      try {
        const data = await geocodeApi.search(q);
        setResults(data.slice(0, 5));
        setOpen(true);
      } catch {}
      finally { setSearching(false); }
    }, 400);
  }, []);

  return (
    <div className="relative" ref={wrapperRef}>
      <div className={`flex items-center border rounded-xl overflow-hidden transition
        ${disabled ? 'bg-gray-50 border-gray-100' : 'border-gray-200 bg-white'}`}>
        <span className="px-3 text-lg flex-shrink-0">{icon}</span>
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
          onFocus={() => results.length > 0 && setOpen(true)}
          className="flex-1 py-3 pr-3 focus:outline-none text-sm bg-transparent disabled:text-gray-400"
        />
        {searching && <span className="pr-3 text-xs text-gray-400">⏳</span>}
        {query && !disabled && (
          <button onClick={() => { setQuery(''); setResults([]); setOpen(false); onSelect(null); }}
            className="pr-3 text-gray-300 hover:text-gray-500 text-lg leading-none">×</button>
        )}
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-[500] w-full bg-white border border-gray-200 rounded-xl shadow-xl mt-1 max-h-52 overflow-y-auto">
          {results.map((r, i) => (
            <button key={i}
              className="w-full text-left px-4 py-2.5 text-xs text-gray-700 hover:bg-orange-50 border-b border-gray-100 last:border-0 flex gap-2 items-start"
              onClick={() => {
                const loc = { lat: parseFloat(r.lat), lng: parseFloat(r.lon), address: r.display_name };
                setQuery(r.display_name);
                setOpen(false);
                onSelect(loc);
              }}>
              <span className="flex-shrink-0 mt-0.5">📍</span>
              <span className="line-clamp-2">{r.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Status config ──
const STATUS_CONFIG = {
  IDLE:      { color: 'bg-gray-100 text-gray-600',   icon: '🗺️', text: 'Click vào bản đồ hoặc tìm kiếm để chọn điểm đón & đến' },
  SEARCHING: { color: 'bg-blue-50 text-blue-700',    icon: '🔍', text: 'Đang tìm tài xế gần nhất...' },
  MATCHED:   { color: 'bg-green-50 text-green-700',  icon: '✅', text: 'Tài xế đã nhận chuyến! Đang đến đón bạn.' },
  CANCELLED: { color: 'bg-red-50 text-red-600',      icon: '❌', text: 'Không tìm được tài xế. Vui lòng thử lại.' },
  COMPLETED: { color: 'bg-purple-50 text-purple-600',icon: '🎉', text: 'Chuyến đã hoàn thành. Cảm ơn bạn!' },
};

// ── Main ──
export default function CustomerPage({ user, onLogout }) {
  const [mapMode, setMapMode]         = useState('pickup');
  const [pickup, setPickup]           = useState(null);
  const [destination, setDestination] = useState(null);
  const [route, setRoute]             = useState(null);
  const [routeInfo, setRouteInfo]     = useState(null);
  const [vehicleType, setVehicleType] = useState('BIKE');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [status, setStatus]           = useState('IDLE');
  const [tripId, setTripId]           = useState(null);
  const [driverInfo, setDriverInfo]   = useState(null);
  const [etaInfo, setEtaInfo]         = useState(null);
  const [loading, setLoading]         = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);

  // ── CHAT ADDED ──
  const [chatOpen, setChatOpen]       = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const isBooked = ['SEARCHING', 'MATCHED'].includes(status);
  

// Thêm vào CustomerPage, sau các useState declarations:
useEffect(() => {
  tripApi.getActive()
    .then(res => {
      const data = res.data.data ?? res.data.result ?? res.data;
      if (!data || data.status === 'IDLE') return;

      setTripId(data.tripId);
      setStatus(data.status);

      if (data.pickup) {
        setPickup({ address: data.pickup, lat: null, lng: null });
      }
      if (data.destination) {
        setDestination({ address: data.destination, lat: null, lng: null });
      }

      if (data.status === 'MATCHED' && data.driver) {
        setDriverInfo({
          driverId: data.driver.driverId,
          rating:   data.driver.rating,
        });
        setEtaInfo({
          etaMinutes:      data.etaMinutes,
          driverDistanceKm: data.driverDistanceKm,
          driverLat:        data.driver.lat,
          driverLng:        data.driver.lng,
        });
      }
    })
    .catch(() => {
      // Không có chuyến active, giữ IDLE
    });
}, []); // chỉ chạy 1 lần khi mount

  useEffect(() => {
    if (pickup && destination) {
      routeApi.getRoute(pickup, destination, vehicleType).then((r) => {
        if (r) {
          setRoute(r.coordinates);
          setRouteInfo({ distanceKm: r.distanceKm, durationMinutes: r.durationMinutes });
        }
      });
    } else {
      setRoute(null);
      setRouteInfo(null);
    }
  }, [pickup, destination, vehicleType]);

  useEffect(() => {
    connectWS(user.id, user.role, (msg) => {
      console.log('📨 WS customer:', msg);
      if (msg.type === 'MATCHED') {
        setStatus('MATCHED');
        setDriverInfo({ driverId: msg.driverId, rating: msg.rating });
        setEtaInfo({
          etaMinutes: msg.etaMinutes,
          driverDistanceKm: msg.driverDistanceKm,
          driverLat: msg.driverLat,
          driverLng: msg.driverLng,
        });
      } else if (msg.type === 'CANCELLED') {
        setStatus('CANCELLED');
        setEtaInfo(null);
      } else if (msg.type === 'COMPLETED') {
        setStatus('COMPLETED');
        setEtaInfo(null);
      }
    });
    return () => disconnectWS();
  }, [user.id]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) { alert('Trình duyệt không hỗ trợ GPS'); return; }
    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        try {
          const result = await geocodeApi.reverse(lat, lng);
          const address = result.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          setPickup({ lat, lng, address });
          setMapMode('destination');
        } catch {
          setPickup({ lat, lng, address: `${lat.toFixed(4)}, ${lng.toFixed(4)}` });
          setMapMode('destination');
        } finally {
          setGettingLocation(false);
        }
      },
      () => {
        alert('Không thể lấy vị trí. Hãy cho phép truy cập GPS trong trình duyệt.');
        setGettingLocation(false);
      },
      { timeout: 10000 }
    );
  };

  const calcPrice = () => {
    if (!routeInfo) return 0;

    const distance = Number(routeInfo.distanceKm);

    // base fare
    const baseFare =
      vehicleType === 'BIKE'
        ? 12000
        : 25000;

    // giá mỗi km
    const pricePerKm =
      vehicleType === 'BIKE'
        ? 4500
        : 9000;

    // giá mỗi phút
    const pricePerMinute =
      vehicleType === 'BIKE'
        ? 500
        : 1200;

    const total =
      baseFare +
      (distance * pricePerKm) +
      (routeInfo.durationMinutes * pricePerMinute);

    // làm tròn 1000đ
    return Math.round(total / 1000) * 1000;
  };

  const handleBook = async () => {
    if (!pickup || !destination || loading) return;
    if (isBooked) { alert('Bạn đang có chuyến chưa hoàn thành!'); return; }
    setLoading(true);
    try {
      const price = calcPrice();
      const res = await tripApi.book({
        pickupLng:          pickup.lng,
        pickupLat:          pickup.lat,
        pickupAddress:      pickup.address,
        destinationLng:     destination.lng,
        destinationLat:     destination.lat,
        destinationAddress: destination.address,
        vehicleType,
        paymentMethod,
        distanceKm:      parseFloat(routeInfo?.distanceKm || 0),
        durationMinutes: parseInt(routeInfo?.durationMinutes || 0),
        price,
      });
      const payload = res.data.data;
      setTripId(payload.tripId);
      setStatus('SEARCHING');
    } catch (err) {
      const msg = err.response?.data?.message || 'Đặt chuyến thất bại';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };
  const resetState = () => {
  setStatus('IDLE');
  setPickup(null);
  setDestination(null);
  setRoute(null);
  setRouteInfo(null);
  setDriverInfo(null);
  setEtaInfo(null);
  setTripId(null);
  setMapMode('pickup');
  setChatOpen(false);
  setUnreadCount(0);
};
  const handleCancel = async () => {
    if (tripId) {
      try {
        await tripApi.cancel(tripId);
      } catch (err) {
        // Nếu backend báo lỗi (vd chuyến đã complete) vẫn reset FE
        console.warn('Cancel trip error:', err.response?.data?.message);
      }
    }
    resetState();
  };


  const resetBooking = () => {
    setStatus('IDLE');
    setPickup(null);
    setDestination(null);
    setRoute(null);
    setRouteInfo(null);
    setDriverInfo(null);
    setEtaInfo(null);
    setTripId(null);
    setMapMode('pickup');
    // ── CHAT ADDED ──
    setChatOpen(false);
    setUnreadCount(0);
  };

  const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG.IDLE;
  const price = calcPrice();

  return (
    <div className="h-screen flex flex-col bg-gray-50">

      {/* ── Header ── */}
      <div className="bg-white shadow-sm px-6 py-3 flex items-center justify-between z-10 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🛵</span>
          <span className="font-bold text-gray-800 text-lg">RideBooking</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-semibold text-gray-800">{user.fullName}</p>
            <p className="text-xs text-gray-400">{user.email}</p>
          </div>
          <button onClick={onLogout}
            className="text-xs text-red-400 hover:text-red-600 border border-red-200 px-3 py-1.5 rounded-lg transition">
            Đăng xuất
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">

        {/* ── Left panel ── */}
        <div className="w-96 bg-white shadow-md z-10 flex flex-col overflow-y-auto p-5 gap-4">
          <h2 className="font-bold text-gray-700 text-base">Đặt chuyến</h2>

          {!isBooked && (
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl">
              {[['pickup', '🟢', 'Điểm đón'], ['destination', '🔴', 'Điểm đến']].map(([m, ic, label]) => (
                <button key={m} onClick={() => setMapMode(m)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition
                    ${mapMode === m ? 'bg-white shadow text-gray-800' : 'text-gray-500'}`}>
                  {ic} {label}
                </button>
              ))}
            </div>
          )}

          {!isBooked && (
            <button
              onClick={handleUseCurrentLocation}
              disabled={gettingLocation}
              className="w-full py-2.5 border-2 border-dashed border-orange-300 rounded-xl text-sm text-orange-500
                hover:bg-orange-50 transition flex items-center justify-center gap-2 disabled:opacity-50">
              {gettingLocation
                ? <><span className="animate-spin">⏳</span> Đang lấy vị trí...</>
                : <><span>📍</span> Dùng vị trí hiện tại làm điểm đón</>}
            </button>
          )}

          <AddressSearch
            placeholder="Tìm điểm đón..."
            value={pickup?.address}
            icon="🟢"
            disabled={isBooked}
            onSelect={(loc) => { setPickup(loc); if (loc) setMapMode('destination'); }}
          />
          <AddressSearch
            placeholder="Tìm điểm đến..."
            value={destination?.address}
            icon="🔴"
            disabled={isBooked}
            onSelect={(loc) => setDestination(loc)}
          />

          {pickup && (
            <div className="bg-green-50 rounded-xl p-3 text-xs text-green-700 flex gap-2">
              <span className="flex-shrink-0 font-semibold">🟢 Đón:</span>
              <span className="line-clamp-2">{pickup.address}</span>
            </div>
          )}
          {destination && (
            <div className="bg-red-50 rounded-xl p-3 text-xs text-red-600 flex gap-2">
              <span className="flex-shrink-0 font-semibold">🔴 Đến:</span>
              <span className="line-clamp-2">{destination.address}</span>
            </div>
          )}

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

          {!isBooked && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">Loại xe</p>
              <div className="flex gap-2">
                {[['BIKE', '🛵', 'Xe máy'], ['CAR', '🚗', 'Ô tô']].map(([v, ic, label]) => (
                  <button key={v} onClick={() => setVehicleType(v)}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition
                      ${vehicleType === v ? 'border-orange-400 bg-orange-50 text-orange-600' : 'border-gray-200 text-gray-600'}`}>
                    {ic} {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isBooked && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">Thanh toán</p>
              <div className="flex gap-2">
                {[['CASH', '💵', 'Tiền mặt'], ['CARD', '💳', 'Thẻ']].map(([v, ic, label]) => (
                  <button key={v} onClick={() => setPaymentMethod(v)}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition
                      ${paymentMethod === v ? 'border-orange-400 bg-orange-50 text-orange-600' : 'border-gray-200 text-gray-600'}`}>
                    {ic} {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {price > 0 && (
            <div className="bg-orange-50 rounded-xl p-4 flex justify-between items-center">
              <span className="text-sm text-gray-600">Giá ước tính</span>
              <span className="text-xl font-bold text-orange-500">
                {price.toLocaleString('vi-VN')} đ
              </span>
            </div>
          )}

          <div className={`rounded-xl p-3 text-sm flex items-center gap-2 ${statusCfg.color}`}>
            <span className="text-lg flex-shrink-0">{statusCfg.icon}</span>
            <span>{statusCfg.text}</span>
          </div>

          {status === 'MATCHED' && etaInfo?.etaMinutes != null && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">🚗 Tài xế đang đến</p>
              <div className="flex justify-between items-center">
                <div className="text-center">
                  <p className="text-2xl font-bold text-blue-600">{etaInfo.etaMinutes}</p>
                  <p className="text-xs text-gray-400">phút nữa</p>
                </div>
                <div className="w-px h-10 bg-blue-200" />
                <div className="text-center">
                  <p className="text-2xl font-bold text-blue-600">{etaInfo.driverDistanceKm}</p>
                  <p className="text-xs text-gray-400">km</p>
                </div>
              </div>
            </div>
          )}

          {status === 'MATCHED' && driverInfo && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <p className="font-semibold text-green-700 mb-2">🧑‍💼 Thông tin tài xế</p>
              <div className="flex justify-between text-sm text-gray-600">
                <span>ID: ...{driverInfo.driverId?.slice(-8)}</span>
                <span>⭐ {driverInfo.rating}</span>
              </div>
            </div>
          )}

          {/* ── CHAT ADDED: nút chat hiện khi đã MATCHED ── */}
          {status === 'MATCHED' && tripId && (
            <button
              onClick={() => { setChatOpen(true); setUnreadCount(0); }}
              className="relative w-full py-3 bg-blue-500 hover:bg-blue-600 active:scale-95 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2">
              <span className="text-base">💬</span>
              Chat với tài xế
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1 shadow-md">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          )}

          {tripId && status !== 'IDLE' && (
            <div className="text-xs text-gray-400 text-center">
              Mã chuyến: <span className="font-mono">{tripId.slice(-12)}</span>
            </div>
          )}

          <div className="flex gap-3 mt-auto pt-2">
            {(status === 'IDLE' || status === 'CANCELLED' || status === 'COMPLETED') && (
              <button
                onClick={handleBook}
                disabled={!pickup || !destination || loading}
                className="flex-1 py-3.5 bg-orange-500 hover:bg-orange-600 active:scale-95
                  text-white font-bold rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed">
                {loading ? '⏳ Đang đặt...' : '🛵 Đặt chuyến'}
              </button>
            )}
            {/* Nút hủy khi đang SEARCHING */}
{status === 'SEARCHING' && (
  <button onClick={handleCancel}
    className="flex-1 py-3.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition">
    ✕ Huỷ tìm kiếm
  </button>
)}

{/* Nút hủy khi đã MATCHED */}
{status === 'MATCHED' && (
  <button onClick={handleCancel}
    className="flex-1 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold rounded-xl transition text-sm">
    Đặt chuyến mới
  </button>
)}

{/* Nút đặt mới sau CANCELLED hoặc COMPLETED
{(status === 'CANCELLED' || status === 'COMPLETED') && (
  <>
    <button
      onClick={handleBook}
      disabled={!pickup || !destination || loading}
      className="flex-1 py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl transition disabled:opacity-40">
      {loading ? '⏳ Đang đặt...' : '🛵 Đặt chuyến'}
    </button>
    <button onClick={resetState}
      className="px-4 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition">
      Mới
    </button>
  </>
)} */}
          </div>
        </div>

        {/* ── Map ── */}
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
              onPickup={(loc) => { setPickup(loc); setMapMode('destination'); }}
              onDestination={setDestination}
            />
            {pickup && (
              <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
                <Popup><b>🟢 Điểm đón</b><br /><span className="text-xs">{pickup.address}</span></Popup>
              </Marker>
            )}
            {destination && (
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
            {route && <Polyline positions={route} color="#f97316" weight={4} opacity={0.8} />}
          </MapContainer>

          {!isBooked && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur
              px-4 py-2 rounded-full text-sm text-gray-600 shadow-md pointer-events-none z-10">
              {mapMode === 'pickup' ? '🟢 Click chọn điểm đón' : '🔴 Click chọn điểm đến'}
            </div>
          )}

          {status === 'SEARCHING' && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-20">
              <div className="bg-white rounded-2xl p-6 text-center shadow-2xl">
                <div className="text-4xl mb-3 animate-bounce">🛵</div>
                <p className="font-semibold text-gray-800">Đang tìm tài xế...</p>
                <p className="text-xs text-gray-400 mt-1">Vui lòng chờ trong giây lát</p>
              </div>
            </div>
          )}

          {status === 'COMPLETED' && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-20">
              <div className="bg-white rounded-2xl p-8 text-center shadow-2xl">
                <div className="text-5xl mb-3">🎉</div>
                <p className="font-bold text-gray-800 text-lg">Chuyến hoàn thành!</p>
                <p className="text-xs text-gray-400 mt-1 mb-4">Cảm ơn bạn đã sử dụng dịch vụ</p>
                <button onClick={resetBooking}
                  className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl transition">
                  Đặt chuyến mới
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── CHAT ADDED: ChatPanel ── */}
      <ChatPanel
        tripId={tripId}
        currentUserId={user.id}
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        onUnread={() => setUnreadCount(n => n + 1)}
      />
    </div>
  );
}