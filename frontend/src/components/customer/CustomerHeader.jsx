export default function CustomerHeader({ user, onLogout }) {
  return (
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
  );
}