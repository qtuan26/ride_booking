export default function DriverHeader({ user, isOnline, wsConnected, statusLoading, onToggle, onLogout }) {
  return (
    <header className="flex-shrink-0 bg-white border-b border-stone-100 shadow-sm px-5 py-3 flex items-center justify-between z-20">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-2xl flex items-center justify-center text-lg"
          style={{ background: 'linear-gradient(135deg,#fef3c7,#fed7aa)' }}>🛵</div>
        <div>
          <p className="font-black text-gray-900 text-sm leading-tight">
            Ride<span style={{ color: '#ea580c' }}>Go</span>
            <span className="ml-2 text-xs font-semibold text-gray-400 bg-stone-100 px-2 py-0.5 rounded-full">
              Tài xế
            </span>
          </p>
          <p className="text-xs text-gray-400">{user.fullName} · {user.email}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* WS status */}
        <div className="hidden sm:flex items-center gap-1.5 bg-stone-50 border border-stone-200 px-2.5 py-1.5 rounded-full">
          <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
          <span className="text-xs font-medium text-gray-500">
            {wsConnected ? 'Kết nối' : 'Mất kết nối'}
          </span>
        </div>

        {/* Toggle online */}
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold hidden sm:block ${isOnline ? 'text-emerald-600' : 'text-gray-400'}`}>
            {isOnline ? 'Online' : 'Offline'}
          </span>
          <button
            onClick={onToggle}
            disabled={statusLoading}
            className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 disabled:opacity-50
              ${isOnline ? 'bg-emerald-500' : 'bg-stone-200'}`}
          >
            <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform
              ${isOnline ? 'translate-x-7' : 'translate-x-1'}`} />
          </button>
        </div>

        <button onClick={onLogout}
          className="text-xs font-medium text-gray-500 hover:text-gray-800 border border-stone-200 px-3 py-1.5 rounded-xl transition bg-white">
          Đăng xuất
        </button>
      </div>
    </header>
  );
}