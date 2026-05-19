import { useState, useEffect, useRef } from 'react';

const COUNTDOWN = 30;

export default function RideRequestModal({ request, onAccept, onReject }) {
  const [countdown, setCountdown] = useState(COUNTDOWN);
  const timer = useRef(null);

  useEffect(() => {
    timer.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timer.current); onReject('timeout'); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer.current);
  }, []);

  const mins     = Math.floor(countdown / 60);
  const secs     = countdown % 60;
  const progress = (countdown / COUNTDOWN) * 100;
  const urgent   = countdown <= 10;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden border border-stone-100"
        style={{ animation: 'modalPop 0.35s cubic-bezier(0.34,1.56,0.64,1)' }}>

        {/* Progress bar */}
        <div className="h-1.5 bg-stone-100">
          <div className={`h-full transition-all duration-1000 ${urgent ? 'bg-red-500' : 'bg-amber-500'}`}
            style={{ width: `${progress}%` }} />
        </div>

        <div className="p-6">
          {/* Title + countdown */}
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
            </div>
          </div>

          {/* Pickup → Destination */}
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

          {/* Price + Distance */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3.5 text-center">
              <p className="text-xs text-amber-600 font-medium mb-1">Giá chuyến</p>
              <p className="font-black text-amber-600 text-2xl leading-tight">
                {parseInt(request.price || 0).toLocaleString('vi-VN')}
                <span className="text-sm font-semibold">đ</span>
              </p>
            </div>
            <div className="bg-sky-50 border border-sky-100 rounded-2xl p-3.5 text-center">
              <p className="text-xs text-sky-600 font-medium mb-1">Khoảng cách</p>
              <p className="font-black text-sky-600 text-2xl leading-tight">
                {request.distanceKm}<span className="text-sm font-semibold"> km</span>
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button onClick={() => onReject('manual')}
              className="flex-1 py-3.5 bg-stone-100 hover:bg-stone-200 text-gray-700 font-semibold rounded-2xl transition text-sm">
              Từ chối
            </button>
            <button onClick={onAccept}
              className="flex-1 py-3.5 text-white font-bold rounded-2xl transition text-sm active:scale-95"
              style={{ background: 'linear-gradient(135deg,#f59e0b,#ea580c)', boxShadow: '0 4px 20px rgba(245,158,11,.35)' }}>
              ✓ Nhận chuyến
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}