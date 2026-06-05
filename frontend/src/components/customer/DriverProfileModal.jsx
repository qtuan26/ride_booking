// components/customer/DriverProfileModal.jsx

import { useEffect, useState } from 'react';
import { driverApi } from '../../services/api';

export default function DriverProfileModal({ driverId, onClose }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!driverId) return;
    setLoading(true);
    driverApi.getProfile(driverId)
      .then(res => setProfile(res.data.data))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [driverId]);

  // Đóng khi click backdrop
  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-start"
      onClick={handleBackdropClick}
    >
      {/* Backdrop mờ nhẹ */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]" onClick={onClose} />

      {/* Modal gắn vào góc sidebar (w-96 = sidebar width) */}
      <div className="relative w-96 bg-white rounded-t-2xl shadow-2xl border border-gray-100
        animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-green-500 to-emerald-600 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🧑‍💼</span>
            <span className="font-bold text-white text-base">Thông tin tài xế</span>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center
              justify-center text-white text-sm transition active:scale-95">
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-3 py-8 text-gray-400">
              <span className="animate-spin text-xl">⏳</span>
              <span className="text-sm">Đang tải...</span>
            </div>
          ) : !profile ? (
            <p className="text-center text-sm text-red-400 py-6">
              Không thể tải thông tin tài xế.
            </p>
          ) : (
            <div className="space-y-4">

              {/* Rating + Tổng chuyến */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-yellow-500">
                    ⭐ {profile.rating?.toFixed(1) ?? '—'}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">Đánh giá</p>
                </div>
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-blue-600">
                    {profile.totalTrips ?? 0}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">Chuyến đã đi</p>
                </div>
              </div>

              {/* Thông tin xe */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Phương tiện
                </p>

                {/* Loại xe + Model */}
                <div className="flex items-center gap-3">
                  <span className="text-2xl">
                    {profile.vehicleType === 'CAR' ? '🚗' : '🛵'}
                  </span>
                  <div>
                    <p className="font-semibold text-gray-700 text-sm">
                      {profile.vehicleModel ?? 'Không rõ'}
                    </p>
                    <p className="text-xs text-gray-400">
                      {profile.vehicleType === 'CAR' ? 'Ô tô' : 'Xe máy'}
                    </p>
                  </div>
                </div>

                {/* Biển số */}
                {profile.plateNumber && (
                  <div className="flex items-center gap-3 pt-1 border-t border-gray-200">
                    <span className="text-xs text-gray-400 w-16 flex-shrink-0">Biển số</span>
                    <span className="font-mono font-bold tracking-widest text-sm
                      bg-yellow-100 border-2 border-yellow-400 text-yellow-900
                      px-3 py-1 rounded-lg">
                      {profile.plateNumber}
                    </span>
                  </div>
                )}
              </div>

              {/* Driver ID nhỏ ở cuối */}
              <p className="text-center text-xs text-gray-300 font-mono">
                ID: ...{profile.driverId?.slice(-10)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Animation keyframe */}
      <style>{`
        @keyframes slide-up {
          from { transform: translateY(100%); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        .animate-slide-up { animation: slide-up 0.25s cubic-bezier(0.32,0.72,0,1) both; }
      `}</style>
    </div>
  );
}