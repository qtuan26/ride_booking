import AddressSearch from './AddressSearch';
import DriverProfileModal from './DriverProfileModal';
import { useState } from 'react';

const STATUS_CONFIG = {
  IDLE:      { color: 'bg-gray-100 text-gray-600',    icon: '🗺️', text: 'Click vào bản đồ hoặc tìm kiếm để chọn điểm đón & đến' },
  SEARCHING: { color: 'bg-blue-50 text-blue-700',     icon: '🔍', text: 'Đang tìm tài xế gần nhất...' },
  MATCHED:   { color: 'bg-green-50 text-green-700',   icon: '✅', text: 'Tài xế đã nhận chuyến! Đang đến đón bạn.' },
  CANCELLED: { color: 'bg-red-50 text-red-600',       icon: '❌', text: 'Không tìm được tài xế. Vui lòng thử lại.' },
  COMPLETED: { color: 'bg-purple-50 text-purple-600', icon: '🎉', text: 'Chuyến đã hoàn thành. Cảm ơn bạn!' },
};

export default function CustomerSidebar({
  mapMode, setMapMode,
  pickup, setPickup,
  destination, setDestination,
  vehicleType, setVehicleType,
  paymentMethod, setPaymentMethod,
  status, tripId,
  driverInfo, etaInfo,
  routeInfo, price,
  loading, gettingLocation, isBooked,
  chatOpen, setChatOpen,
  unreadCount, setUnreadCount,
  handleBook, handleCancel, resetState,
  handleUseCurrentLocation,
  webrtc,
}) {
  const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG.IDLE;
  const [showDriverProfile, setShowDriverProfile] = useState(false);

  return (
    <div className="w-96 bg-white shadow-md z-10 flex flex-col overflow-y-auto p-5 gap-4">
      <h2 className="font-bold text-gray-700 text-base">Đặt chuyến</h2>

      {/* Tab pickup / destination */}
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

      {/* Dùng vị trí hiện tại */}
      {!isBooked && (
        <button onClick={handleUseCurrentLocation} disabled={gettingLocation}
          className="w-full py-2.5 border-2 border-dashed border-orange-300 rounded-xl text-sm text-orange-500
            hover:bg-orange-50 transition flex items-center justify-center gap-2 disabled:opacity-50">
          {gettingLocation
            ? <><span className="animate-spin">⏳</span> Đang lấy vị trí...</>
            : <><span>📍</span> Dùng vị trí hiện tại làm điểm đón</>}
        </button>
      )}

      {/* Address search */}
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
        onSelect={setDestination}
      />

      {/* Địa chỉ đã chọn */}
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

      {/* Loại xe */}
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

      {/* Thanh toán */}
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

      {/* Giá ước tính */}
      {price > 0 && (
        <div className="bg-orange-50 rounded-xl p-4 flex justify-between items-center">
          <span className="text-sm text-gray-600">Giá ước tính</span>
          <span className="text-xl font-bold text-orange-500">
            {price.toLocaleString('vi-VN')} đ
          </span>
        </div>
      )}

      {/* Status badge */}
      <div className={`rounded-xl p-3 text-sm flex items-center gap-2 ${statusCfg.color}`}>
        <span className="text-lg flex-shrink-0">{statusCfg.icon}</span>
        <span>{statusCfg.text}</span>
      </div>

      {/* ETA */}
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

      {/* Driver info — bấm để xem chi tiết */}
      {status === 'MATCHED' && driverInfo && (
        <>
          <button
            onClick={() => setShowDriverProfile(true)}
            className="w-full bg-green-50 border border-green-200 hover:border-green-400
              hover:bg-green-100 active:scale-[0.98] rounded-xl p-4 transition text-left group">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-green-700 text-sm">🧑‍💼 Thông tin tài xế</p>
              <span className="text-xs text-green-500 group-hover:translate-x-0.5 transition">
                Xem chi tiết →
              </span>
            </div>
            <div className="flex justify-between text-sm text-gray-600 mt-2">
              <span className="font-mono text-xs text-gray-400">
                ...{driverInfo.driverId?.slice(-8)}
              </span>
              <span>⭐ {driverInfo.rating}</span>
            </div>
          </button>

          {showDriverProfile && (
            <DriverProfileModal
              driverId={driverInfo.driverId}
              onClose={() => setShowDriverProfile(false)}
            />
          )}
        </>
      )}

      {/* MATCHED actions: Chat + Call */}
      {status === 'MATCHED' && tripId && (
        <>
          {/* Chat */}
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

          {/* Call buttons — chỉ hiện khi idle */}
          {webrtc?.callState === 'idle' && (
            <div className="flex gap-2">
              <button
                onClick={() => webrtc.startCall('voice')}
                className="flex-1 py-2.5 bg-green-500 hover:bg-green-600 active:scale-95
                  text-white font-semibold rounded-xl transition text-sm
                  flex items-center justify-center gap-1.5">
                📞 Gọi thoại
              </button>
              <button
                onClick={() => webrtc.startCall('video')}
                className="flex-1 py-2.5 bg-purple-500 hover:bg-purple-600 active:scale-95
                  text-white font-semibold rounded-xl transition text-sm
                  flex items-center justify-center gap-1.5">
                📹 Video
              </button>
            </div>
          )}

          {/* Badge trạng thái khi đang trong cuộc gọi */}
          {webrtc?.callState && webrtc.callState !== 'idle' && (
            <div className="flex items-center justify-center gap-2 py-2.5
              bg-green-50 border border-green-200 rounded-xl">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-sm font-semibold text-green-700">
                {webrtc.callState === 'calling'   && '⏳ Đang gọi...'}
                {webrtc.callState === 'receiving' && '📞 Có cuộc gọi đến'}
                {webrtc.callState === 'connected' && `🟢 ${webrtc.callDuration}`}
              </span>
            </div>
          )}
        </>
      )}

      {/* Trip ID */}
      {tripId && status !== 'IDLE' && (
        <div className="text-xs text-gray-400 text-center">
          Mã chuyến: <span className="font-mono">{tripId.slice(-12)}</span>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-3 mt-auto pt-2">
        {(status === 'IDLE' || status === 'CANCELLED' || status === 'COMPLETED') && (
          <button onClick={handleBook}
            disabled={!pickup || !destination || loading}
            className="flex-1 py-3.5 bg-orange-500 hover:bg-orange-600 active:scale-95
              text-white font-bold rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed">
            {loading ? '⏳ Đang đặt...' : '🛵 Đặt chuyến'}
          </button>
        )}
        {(status === 'CANCELLED' || status === 'COMPLETED') && (
          <button onClick={resetState}
            className="px-4 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition">
            Mới
          </button>
        )}
        {status === 'SEARCHING' && (
          <button onClick={handleCancel}
            className="flex-1 py-3.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition">
            ✕ Huỷ tìm kiếm
          </button>
        )}
        {status === 'MATCHED' && (
          <button onClick={handleCancel}
            className="flex-1 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold rounded-xl transition text-sm">
            Hủy chuyến
          </button>
        )}
      </div>
    </div>
  );
}