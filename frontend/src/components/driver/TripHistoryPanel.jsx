// components/driver/TripHistoryPanel.jsx
import { useEffect, useState } from 'react';
import { tripApi } from '../../services/api';

const METHOD_LABEL  = { CASH: '💵 Tiền mặt', CARD: '💳 Thẻ' };
const VEHICLE_ICON  = { CAR: '🚗', BIKE: '🛵' };
const VEHICLE_LABEL = { CAR: 'Ô tô',  BIKE: 'Xe máy' };

function formatTime(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function TripHistoryPanel({ isOpen, onClose }) {
  const [trips,   setTrips]   = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    tripApi.getHistory()
      .then(res => setTrips(res.data.data ?? []))
      .catch(()  => setTrips([]))
      .finally(() => setLoading(false));
  }, [isOpen]);

  const totalEarnings = trips.reduce((s, t) => s + (t.price ?? 0), 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex" onClick={e => e.target === e.currentTarget && onClose()}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/25 backdrop-blur-[2px]" onClick={onClose} />

      {/* Panel slide từ trái */}
      <div className="relative w-80 h-full bg-white shadow-2xl flex flex-col overflow-hidden"
        style={{ animation: 'slideInLeft .28s cubic-bezier(.32,.72,0,1) both' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 flex-shrink-0">
          <div>
            <h2 className="font-black text-gray-900 text-base">Lịch sử chuyến</h2>
            <p className="text-xs text-gray-400 mt-0.5">{trips.length} chuyến đã hoàn thành</p>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center
              justify-center text-gray-500 text-sm transition active:scale-95">
            ✕
          </button>
        </div>

        {/* Tổng thu nhập */}
        {trips.length > 0 && (
          <div className="mx-4 mt-4 flex-shrink-0 bg-amber-50 border border-amber-100
            rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-600 font-semibold">Tổng thu nhập</p>
              <p className="font-black text-2xl text-amber-600 leading-tight mt-0.5">
                {totalEarnings.toLocaleString('vi-VN')}
                <span className="text-sm font-semibold">đ</span>
              </p>
            </div>
            <span className="text-3xl">💰</span>
          </div>
        )}

        {/* Danh sách */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 panel-scroll">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-gray-400">
              <span className="animate-spin text-xl">⏳</span>
              <span className="text-sm">Đang tải...</span>
            </div>
          ) : trips.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-300 gap-3">
              <span className="text-5xl">🗂️</span>
              <p className="text-sm">Chưa có chuyến nào.</p>
            </div>
          ) : trips.map((trip, i) => (
            <div key={trip.tripId}
              className="bg-stone-50 border border-stone-100 hover:border-stone-200
                rounded-2xl p-4 space-y-3 transition">

              {/* Số thứ tự + Thời gian */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-400">#{trips.length - i}</span>
                <span className="text-xs text-gray-400">{formatTime(trip.createdAt)}</span>
              </div>

              {/* Route */}
              <div className="space-y-1.5">
                <div className="flex gap-2 items-start">
                  <span className="text-xs mt-0.5 flex-shrink-0">🟢</span>
                  <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">{trip.pickup ?? '—'}</p>
                </div>
                <div className="flex gap-2 items-start">
                  <span className="text-xs mt-0.5 flex-shrink-0">🔴</span>
                  <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">{trip.destination ?? '—'}</p>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-200">
                <div className="text-center">
                  <p className="text-xs font-black text-gray-800">{trip.distanceKm?.toFixed(1)} km</p>
                  <p className="text-[10px] text-gray-400">quãng đường</p>
                </div>
                <div className="text-center">
                  <p className="text-xs font-black text-gray-800">{trip.durationMinutes} ph</p>
                  <p className="text-[10px] text-gray-400">thời gian</p>
                </div>
                <div className="text-center">
                  <p className="text-xs font-black text-amber-600">
                    {trip.price?.toLocaleString('vi-VN')}đ
                  </p>
                  <p className="text-[10px] text-gray-400">thu nhập</p>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-1 border-t border-stone-200">
                <span className="text-xs text-gray-400">
                  {VEHICLE_ICON[trip.vehicleType] ?? '🚗'} {VEHICLE_LABEL[trip.vehicleType] ?? trip.vehicleType}
                </span>
                <span className="text-xs text-gray-400">
                  {METHOD_LABEL[trip.paymentMethod] ?? trip.paymentMethod}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes slideInLeft {
          from { transform: translateX(-100%); opacity: 0; }
          to   { transform: translateX(0);     opacity: 1; }
        }
      `}</style>
    </div>
  );
}