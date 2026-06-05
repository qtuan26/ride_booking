import { useState } from 'react';
import TripHistoryPanel from './TripHistoryPanel';

export default function DriverSidebar({
  isOnline, statusLoading, onToggleOnline,
  tripStatus, currentTrip, actionLoading,
  earnings, tripsToday,
  location, locationReady,
  chatOpen, unreadCount, setChatOpen, setUnreadCount,
  onCompleteTrip,
  webrtc,
}) {
  const statusMeta = tripStatus === 'MATCHED'
    ? { label: 'Đang chạy',  dot: 'bg-emerald-500',            text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', desc: 'Đang trên đường đến khách' }
    : isOnline
    ? { label: 'Chờ chuyến', dot: 'bg-sky-500 animate-pulse',  text: 'text-sky-700',     bg: 'bg-sky-50',     border: 'border-sky-200',     desc: 'Đang tìm chuyến đi gần bạn' }
    : { label: 'Đang nghỉ',  dot: 'bg-gray-300',               text: 'text-gray-500',    bg: 'bg-stone-50',   border: 'border-stone-200',   desc: 'Bật online để nhận chuyến' };

  const [historyOpen, setHistoryOpen] = useState(false);

  return (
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

        {/* Nút lịch sử */}
        <button
          onClick={() => setHistoryOpen(true)}
          className="col-span-2 flex items-center justify-between bg-stone-50 border border-stone-100
            hover:border-stone-300 hover:bg-stone-100 active:scale-[0.98] rounded-2xl px-4 py-3 transition">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-xl bg-white border border-stone-200
              flex items-center justify-center text-sm">🗂️</div>
            <span className="text-sm font-bold text-gray-700">Lịch sử chuyến</span>
          </div>
          <span className="text-xs text-gray-400">Xem →</span>
        </button>
      </div>

      <TripHistoryPanel isOpen={historyOpen} onClose={() => setHistoryOpen(false)} />

      {/* Status badge */}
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
          <button onClick={onToggleOnline} disabled={statusLoading}
            className="w-full py-4 rounded-2xl text-white font-black text-sm transition active:scale-95 disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)', boxShadow: '0 4px 20px rgba(16,185,129,.3)' }}>
            {statusLoading ? '⏳ Đang xử lý...' : '🟢 Bật Online nhận chuyến'}
          </button>
        </div>
      )}

      {/* Active trip panel */}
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

          {/* Route info */}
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

          {/* Price + Complete */}
          <div className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-2xl p-3.5 mb-3">
            <div>
              <p className="text-xs text-amber-600 font-medium mb-0.5">Giá chuyến</p>
              <p className="font-black text-xl text-amber-600">
                {parseInt(currentTrip.price || 0).toLocaleString('vi-VN')}
                <span className="text-sm font-semibold">đ</span>
              </p>
            </div>
            <button onClick={onCompleteTrip} disabled={actionLoading}
              className="px-4 py-2.5 text-white font-bold rounded-xl text-xs transition active:scale-95 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#10b981,#059669)', boxShadow: '0 4px 14px rgba(16,185,129,.35)' }}>
              {actionLoading ? '⏳...' : '✓ Hoàn thành'}
            </button>
          </div>

          {/* Chat button */}
          <button
            onClick={() => { setChatOpen(true); setUnreadCount(0); }}
            className="relative w-full py-3 bg-blue-500 hover:bg-blue-600 active:scale-95
              text-white font-bold rounded-2xl transition text-sm
              flex items-center justify-center gap-2 mb-3">
            <span>💬</span> Chat với hành khách
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 bg-red-500 text-white
                text-xs font-bold rounded-full flex items-center justify-center px-1 shadow-md">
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
                  text-white font-bold rounded-2xl transition text-sm
                  flex items-center justify-center gap-1.5">
                📞 Gọi thoại
              </button>
              <button
                onClick={() => webrtc.startCall('video')}
                className="flex-1 py-2.5 bg-purple-500 hover:bg-purple-600 active:scale-95
                  text-white font-bold rounded-2xl transition text-sm
                  flex items-center justify-center gap-1.5">
                📹 Video
              </button>
            </div>
          )}

          {/* Badge trạng thái khi đang trong cuộc gọi */}
          {webrtc?.callState && webrtc.callState !== 'idle' && (
            <div className="flex items-center justify-center gap-2 py-2.5
              bg-green-50 border border-green-200 rounded-2xl">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-sm font-semibold text-green-700">
                {webrtc.callState === 'calling'   && '⏳ Đang gọi...'}
                {webrtc.callState === 'receiving' && '📞 Có cuộc gọi đến'}
                {webrtc.callState === 'connected' && `🟢 ${webrtc.callDuration}`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* GPS */}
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
  );
}